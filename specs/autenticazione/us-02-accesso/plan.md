# Piano di Implementazione: US-02 — Autenticazione e login con ruoli

- **User Story**: `US-02` (`RF2`, `UC2`, D1 V1.2, Backlog Sprint 1)
- **Specifica di riferimento**: `specs/autenticazione/us-02-accesso/spec.md`
- **Epica**: `specs/autenticazione/intent.md`
- **Metodologia**: Test-Driven Development (TDD) — Scrittura rigorosa dei test prima dell'implementazione (Fase RED -> Fase GREEN -> Refactor)
- **Stack**: Node.js 20+ LTS, Express 5, PostgreSQL 16+ (`pg` driver, Repository Pattern, no ORM), Jest, Supertest

---

## 1. Test da scrivere PRIMA dell'implementazione (TDD) e AC Verificati

I seguenti test unitari e di integrazione devono essere creati ed eseguiti prima dello sviluppo dei rispettivi moduli e componenti, attestando preliminarmente l'esito negativo (**Fase Red**) e, successivamente allo sviluppo, l'esito positivo (**Fase Green**).

| ID Test | File Test | Criterio di Accettazione (AC) e Requisiti | Descrizione dello Scenario e Asserzioni |
|---|---|---|---|
| **T01** | `tests/unit/services/jwtService.test.js` | `AC-US02-01`, `AC-US02-04`, `RNF13` | **Generazione e verifica token JWT**: verifica l'emissione del token firmato con `JWT_SECRET`, la codifica corretta dei claims (`userId`, `role`, `status`, `tokenVersion`, `scope`), la gestione della scadenza standard (24h) e di quella provvisoria (30m con scope `password_change`), nonché il rigetto di firme non valide o token scaduti. |
| **T02** | `tests/unit/validators/authValidators.test.js` | `AC-US02-01`, `AC-US02-05` | **Validazione payload login e cambio password**: verifica il fallimento (HTTP 400 `VALIDATION_ERROR`) in caso di:<br>• Email mancante o non conforme RFC 5322 su login;<br>• Password mancante su login;<br>• Nuova password non conforme alla policy di robustezza (min 8 caratteri, maiuscola, minuscola, numero, simbolo);<br>• Nuova password coincidente con la password attuale (`currentPassword === newPassword`). |
| **T03** | `tests/unit/middlewares/authMiddleware.test.js` | `AC-US02-07`, `RNF13` | **Middleware autenticazione cookie**: estrae `auth_token` dai cookie; verifica la validità della firma e il confronto tra `tokenVersion` nel payload e valore a database; rigetta con `401 Unauthorized` se il cookie è assente o il token revocato; intercetta token con scope `password_change` respingendo con `403 Forbidden` (`PASSWORD_CHANGE_REQUIRED`) su route ordinarie. |
| **T04** | `tests/unit/middlewares/rbacMiddleware.test.js` | `AC-US02-07`, `RF2`, `RNF13` | **Middleware RBAC di autorizzazione ruoli**: consente il transito se `req.user.role` soddisfa il ruolo richiesto (`citizen` vs `operator`); blocca le richieste con `403 Forbidden` (`FORBIDDEN_INSUFFICIENT_PERMISSIONS`) se un cittadino tenta di accedere a risorse riservate all'operatore o viceversa. |
| **T05** | `tests/integration/auth/login.test.js` | `AC-US02-01` *(collegato a `AC-US01-01`, `AC-US01-04`)* | **Login cittadino attivo (Scenario 1)**: `POST /api/auth/login` con credenziali valide di un cittadino `active` risponde `200 OK`, imposta l'header `Set-Cookie` con cookie HTTP-only `auth_token` (`SameSite=Strict`, `Path=/`), restituisce `mustChangePassword: false` con i dati minimizzati dell'utente (`id`, `nickname`, `email`, `role`), aggiorna `last_login_at` e azzera `failed_login_attempts`. |
| **T06** | `tests/integration/auth/login.test.js` | `AC-US02-02` *(collegato a `AC-US01-01`, `AC-US01-04`)* | **Blocco account non verificato (Scenario 2)**: `POST /api/auth/login` con credenziali corrette di un utente in stato `pending_verification` risponde `403 Forbidden` con codice `ACCOUNT_NOT_VERIFIED` e messaggio di invito alla verifica; nessun cookie di sessione viene emesso. |
| **T07** | `tests/integration/auth/login.test.js` | `AC-US02-03` *(collegato a `AC-US01-02`, `AC-US01-03`, `RNF12`, `RNF13`)* | **Credenziali errate e anti-enumerazione (Scenario 3)**: `POST /api/auth/login` sia per email inesistente sia per password errata risponde con medesimo codice `401 Unauthorized` (`INVALID_CREDENTIALS`) ed esegue l'operazione in tempo uniforme; incrementa `failed_login_attempts` se l'utente esiste. |
| **T08** | `tests/integration/auth/login.test.js` | `AC-US02-04` *(collegato a `AC-US01-01`, `AC-EPIC-AUTH-05`)* | **Primo accesso Operatore Comunale (Scenario 4)**: `POST /api/auth/login` con credenziali di un operatore provisionato con `must_change_password = true` risponde `200 OK` con `mustChangePassword: true`, ed emette cookie `auth_token` con scope provvisorio `password_change` e durata limitata a 30 minuti. |
| **T09** | `tests/integration/auth/changePassword.test.js` | `AC-US02-05` *(collegato a `AC-US01-02`, `AC-EPIC-AUTH-05`)* | **Cambio password obbligatorio operatore (Scenario 5)**: `POST /api/auth/change-password` invocato con token provvisorio aggiorna la password a DB con nuovo hash, imposta `must_change_password = false`, incrementa `token_version`, aggiorna `password_changed_at`, risponde `200 OK` ed emette il cookie definitivo con pieni poteri operatore. |
| **T10** | `tests/integration/auth/googleOAuthLogin.test.js` | `AC-US02-06`, `AC-US02-07` *(collegato a `AC-US01-06`, `AC-US01-07`, `RF2`)* | **Login Google cittadino e blocco operatore (Scenari 6 e 7)**: callback Google per cittadino attivo esistente emette cookie `auth_token` e reindirizza `302 Found` alla mappa; tentativo di accesso Google con account di ruolo `operator` viene intercettato e bloccato reindirizzando a login con errore `operator_sso_not_allowed`. |
| **T11** | `tests/integration/auth/me.test.js` | `AC-US02-07` *(collegato a `AC-US01-01`, `AC-US01-04`)* | **Introspezione sessione (Scenario 8)**: `GET /api/auth/me` con cookie valido restituisce `200 OK` e DTO sicuro (`id`, `nickname`, `email`, `role`, `status`); senza cookie o con token revocato/scaduto risponde `401 Unauthorized`; con token provvisorio `password_change` risponde `403 Forbidden` (`PASSWORD_CHANGE_REQUIRED`). |
| **T12** | `tests/integration/auth/rbac.test.js` | `AC-US02-07` *(collegato a `AC-US01-01`, `RF2`, `RNF13`)* | **Isolamento ruoli applicativi (Scenario 9)**: chiamata a una route protetta operatore da parte di un cittadino autenticato risponde `403 Forbidden` (`FORBIDDEN_INSUFFICIENT_PERMISSIONS`). |
| **T13** | `tests/integration/auth/logout.test.js` | `AC-US02-08` *(collegato a `AC-US01-01`, `RNF13`)* | **Logout e invalidazione sessione (Scenario 10)**: `POST /api/auth/logout` risponde `200 OK`, imposta cookie `auth_token` con `Max-Age=0` ed `Expires` nel passato, incrementa `token_version` a DB; un successivo accesso con il vecchio JWT fallisce con `401 Unauthorized`. |
| **T14** | `tests/integration/auth/loginRateLimit.test.js` | `AC-US02-09`, `AC-US02-03` *(collegato a `AC-US01-01`, `RNF13`)* | **Protezione brute-force rate limiting (Scenario 11)**: 6 chiamate consecutive con credenziali errate dallo stesso IP/email entro 15 minuti ricevono `429 Too Many Requests` con codice `RATE_LIMIT_EXCEEDED`. |
| **T15** | `tests/unit/scripts/provisionOperator.test.js` | `AC-EPIC-AUTH-05` *(da intent.md §4 e §7)* | **Script CLI Provisioning Operatore**: esecuzione dello script CLI di provisioning crea a database un record `users` con `role = 'operator'`, `status = 'active'`, `must_change_password = true` e il nickname passato via `--nickname` (rifiutato se non valido o già usato), genera una password randomica conforme e visualizza le credenziali iniziali. |

---

## 2. Elenco Ordinato dei Task di Implementazione

### Fase 1: Database & Migrazioni DDL
*Estensione dello schema PostgreSQL tramite migrazione incrementale e script CLI.*
- [x] **Task 1.1**: Creare lo script di migrazione `src/db/migrations/002_add_auth_login_fields.sql`:
  - `ALTER TABLE users ADD COLUMN token_version INT NOT NULL DEFAULT 1`
  - `ALTER TABLE users ADD COLUMN failed_login_attempts INT NOT NULL DEFAULT 0`
  - `ALTER TABLE users ADD COLUMN last_login_at TIMESTAMP WITH TIME ZONE NULL`
  - `ALTER TABLE users ADD COLUMN password_changed_at TIMESTAMP WITH TIME ZONE NULL`
  - `CREATE INDEX idx_users_login_lookup ON users (LOWER(email), status)`
  - `CREATE TABLE auth_audit_logs (...)`
- [x] **Task 1.2**: Aggiornare il runner `src/db/migrate.js` per eseguire ordinatamente le migrazioni `001` e `002` sia in locale che prima dell'avvio della suite di test.
- [x] **Task 1.3**: Creare lo script CLI di provisioning operatore `scripts/provisionOperator.js` (eseguibile via `npm run db:provision:operator`), con generazione password temporanea crittografica conforme ai criteri di complessità e inserimento utente con `role = 'operator'` e `must_change_password = true`. Parametri obbligatori `--email` e `--nickname` (stesse regole di validazione e unicità di US-01).

---

### Fase 2: Scrittura Test TDD (Fase RED)
*Tutti i test vengono implementati ed eseguiti verificando che falliscano per assenza di codice (RED).*
- [x] **Task 2.1**: Creare `tests/unit/services/jwtService.test.js` (T01).
- [x] **Task 2.2**: Estendere `tests/unit/validators/authValidators.test.js` con i test di validazione login e change-password (T02).
- [x] **Task 2.3**: Creare `tests/unit/middlewares/authMiddleware.test.js` (T03).
- [x] **Task 2.4**: Creare `tests/unit/middlewares/rbacMiddleware.test.js` (T04).
- [x] **Task 2.5**: Creare `tests/integration/auth/login.test.js` (T05, T06, T07, T08).
- [x] **Task 2.6**: Creare `tests/integration/auth/changePassword.test.js` (T09).
- [x] **Task 2.7**: Creare `tests/integration/auth/googleOAuthLogin.test.js` (T10).
- [x] **Task 2.8**: Creare `tests/integration/auth/me.test.js` (T11).
- [x] **Task 2.9**: Creare `tests/integration/auth/rbac.test.js` (T12).
- [x] **Task 2.10**: Creare `tests/integration/auth/logout.test.js` (T13).
- [x] **Task 2.11**: Creare `tests/integration/auth/loginRateLimit.test.js` (T14).
- [x] **Task 2.12**: Creare `tests/unit/scripts/provisionOperator.test.js` (T15).

---

### Fase 3: Repository Pattern & Accesso Dati (`pg` nativo)
*Estensione dei metodi SQL di accesso dati senza ORM.*
- [x] **Task 3.1**: Estendere `src/repositories/userRepository.js` aggiungendo i metodi parametrizzati:
  - `updateLastLoginAndResetAttempts(userId)`
  - `incrementFailedAttempts(userId)`
  - `updatePasswordAndClearMustChange(userId, passwordHash)`
  - `incrementTokenVersion(userId)`
  - `lockUserUntil(userId, lockTimestamp)` *(omesso: rate limiting senza lockout su DB da spec RNF13)*
  - `findByIdWithTokenVersion(userId)`
- [x] **Task 3.2**: Creare `src/repositories/auditLogRepository.js` con metodo parametrizzato:
  - `createAuditLog({ userId, email, eventType, ipAddress, userAgent })`

---

### Fase 4: Servizi di Dominio, DTO e Logica Applicativa
- [x] **Task 4.1**: Creare `src/services/jwtService.js`:
  - `generateAuthToken({ userId, role, status, tokenVersion })` (durata 24h, scope standard)
  - `generateTemporaryChangePasswordToken({ userId, role, tokenVersion })` (durata 30m, scope `password_change`)
  - `verifyToken(token)`
- [x] **Task 4.2**: Creare `src/dtos/userDto.js`:
  - `toSafeUserObject(user)` per serializzare solo `id`, `nickname`, `email`, `role`, `status` escludendo password, token_version e google_id (RNF5).
- [x] **Task 4.3**: Estendere `src/services/authService.js` con i flussi di business:
  - `login({ email, password, ipAddress, userAgent })`: gestione credenziali, verifica stato active vs pending, calcolo timing costante, intercettazione `must_change_password`, gestione contatore tentativi falliti e audit log.
  - `changePassword({ userId, currentPassword, newPassword })`: verifica password attuale, check robustezza e diversità, aggiornamento a DB e incremento `token_version`.
  - `logout({ userId })`: incremento `token_version` e audit log.
  - `getCurrentUserProfile(userId)`: estrazione dati utente safe.
- [x] **Task 4.4**: Aggiornare `src/services/googleAuthService.js` per impedire il login SSO ad account con ruolo `operator` (gestione conflitto RF2 / vincolo sicurezza).

---

### Fase 5: Middleware di Autenticazione, RBAC e Rate Limiting
- [x] **Task 5.1**: Estendere `src/middlewares/validationMiddleware.js` con gli schemi di validazione per `login` e `changePassword`.
- [x] **Task 5.2**: Creare `src/middlewares/authenticateMiddleware.js`:
  - Estrazione token da `req.cookies.auth_token`.
  - Validazione JWT e verifica congruenza `tokenVersion` da DB.
  - Iniezione `req.user`.
  - Blocco route ordinarie con `403 Forbidden (PASSWORD_CHANGE_REQUIRED)` se il token ha scope `password_change`.
- [x] **Task 5.3**: Creare `src/middlewares/rbacMiddleware.js`:
  - Factory function `requireRole(...allowedRoles)` per il controllo di autorizzazione ruoli.
- [x] **Task 5.4**: Creare `src/middlewares/loginRateLimiterMiddleware.js`:
  - Policy rate limiting dedicata su `POST /api/auth/login` (5 tentativi falliti consecutivi per IP/email in 15 min con `429 Too Many Requests`).

---

### Fase 6: Controller, Route Express e Configurazione Cookie
- [x] **Task 6.1**: Creare gli handler in `src/controllers/authController.js`:
  - `login`: impostazione cookie `auth_token` con opzioni `httpOnly: true`, `secure: isProduction`, `sameSite: 'strict'`, `path: '/'`.
  - `changePassword`: impostazione nuovo cookie definitivo post cambio password.
  - `me`: ritorno DTO utente verificato.
  - `logout`: cancellazione cookie con `res.clearCookie('auth_token')`.
- [x] **Task 6.2**: Estendere `src/routes/authRoutes.js`:
  - Collegare `POST /api/auth/login` (rate limiter + validation + controller).
  - Collegare `POST /api/auth/change-password` (authenticate + validation + controller).
  - Collegare `GET /api/auth/me` (authenticate + controller).
  - Collegare `POST /api/auth/logout` (controller).
- [x] **Task 6.3**: Verificare l'integrazione di `cookie-parser` in `src/app.js` e la corretta propagazione dei cookie signed/unsigned.

---

### Fase 7: Collaudo, Fase GREEN & Refactor
- [x] **Task 7.1**: Esecuzione della suite completa `npm test` verificando il superamento al 100% di tutti i 15 test (T01 - T15).
- [x] **Task 7.2**: Verifica manuale e automatica della prevenzione anti-enumerazione (tempi e payload identici per credenziali errate).
- [x] **Task 7.3**: Verifica di sicurezza cookie: assenza di accesso lato JavaScript (`document.cookie`), flag `SameSite=Strict`, revoca immediata al logout o al cambio password tramite verifica `token_version`.

---

## 3. Matrice delle Dipendenze tra i Task

```
[Fase 1: Database & Migrazione DDL 002] (Task 1.1 - 1.2)
         │
         ├───► [Fase 1: Script CLI Provisioning Operatore] (Task 1.3)
         │
         ▼
[Fase 2: Scrittura Test TDD T01 - T15] (Task 2.1 - 2.12) <--- [RED]
         │
         ├────────────────────────────────────────┬────────────────────────────────────────┐
         ▼                                        ▼                                        ▼
[Fase 3: UserRepository & AuditLog]     [Fase 4: JwtService]                      [Fase 4: UserDto Safe]
    (Task 3.1 - 3.2)                         (Task 4.1)                                 (Task 4.2)
         │                                        │                                        │
         └────────────────────────────────────────┼────────────────────────────────────────┘
                                                  ▼
                               [Fase 4: AuthService Orchestratore] (Task 4.3 - 4.4)
                                                  │
                                                  ▼
                               [Fase 5: Middleware Auth, RBAC, RateLimit] (Task 5.1 - 5.4)
                                                  │
                                                  ▼
                               [Fase 6: Controller & Route Express] (Task 6.1 - 6.3)
                                                  │
                                                  ▼
                               [Fase 7: Esecuzione Suite Test Completa] (Task 7.1 - 7.3) <--- [GREEN]
```

### Dettaglio Dipendenze Bloccanti:
1. **Fase 1 -> Fase 2**: I test di integrazione del database richiedono le nuove colonne (`token_version`, `failed_login_attempts`, `last_login_at`, `password_changed_at`) per potersi eseguire.
2. **Fase 2 -> Fasi 3-6**: Nessun componente software di produzione può essere scritto prima che i rispettivi file di test siano stati definiti e abbiano attestato esito RED.
3. **Fase 3 & 4.1-4.2 -> Fase 4.3**: `authService.js` orchestra il login, il cambio password e il logout, e dipende direttamente dai metodi di `userRepository`, `jwtService` e `userDto`.
4. **Fase 4 -> Fase 5**: I middleware di autenticazione e RBAC dipendono dalla verifica dei token (`jwtService`) e dal recupero delle versioni a database (`userRepository`).
5. **Fase 5 -> Fase 6**: I controller e le route necessitano dei middleware pronti per comporre la pipeline Express.
6. **Fase 6 -> Fase 7**: L'esecuzione finale e la fase GREEN certificano la conformità funzionale e non funzionale di US-02.
