# Piano di Implementazione: US-01 — Registrazione utente tramite email/password o Google

- **User Story**: `US-01` (`RF3`, `UC1`, D1 V1.2, Backlog Sprint 1)
- **Specifica di riferimento**: `specs/autenticazione/us-01-registrazione/spec.md`
- **Epica**: `specs/autenticazione/intent.md`
- **Metodologia**: Test-Driven Development (TDD) — Scrittura dei test prima dell'implementazione
- **Stack**: Node.js 20+ LTS, Express 5, PostgreSQL 16+ (`pg` driver, Repository Pattern, no ORM), Jest, Supertest

---

## 1. Test da scrivere PRIMA dell'implementazione (TDD) e AC Verificati

I seguenti test unitari e di integrazione devono essere creati ed eseguiti prima dello sviluppo dei rispettivi componenti, attestando inizialmente l'esito negativo (**Fase Red**) e, successivamente allo sviluppo, l'esito positivo (**Fase Green**).

| ID Test | File Test | Criterio di Accettazione (AC) | Descrizione dello Scenario e Asserzioni |
|---|---|---|---|
| **T01** | `tests/unit/validators/authValidators.test.js` | `AC-US01-02` | **Validazione formato credenziali**: verifica il rigetto con codice `VALIDATION_ERROR` (HTTP 400) se:<br>• Email non conforme a RFC 5322;<br>• Nickname < 3 o > 30 caratteri o contenente caratteri speciali non ammessi (consentiti solo `[a-zA-Z0-9_-]`);<br>• Password non conforme alla policy di robustezza (almeno 8 caratteri, una maiuscola, una minuscola, un numero, un simbolo speciale). |
| **T02** | `tests/unit/services/passwordService.test.js` | `AC-US01-01`, `RNF13` | **Hashing crittografico password**: verifica che la password venga cifrata con salt (bcrypt cost factor >= 12 o Argon2id), che il testo in chiaro non venga mai memorizzato e che la comparazione restituisca esito corretto. |
| **T03** | `tests/unit/services/tokenService.test.js` | `AC-US01-01`, `AC-US01-04` | **Generazione e hashing token**: verifica la generazione di token casuali crittograficamente sicuri (`crypto.randomBytes(32)`) e la corretta produzione dell'hash SHA-256 esadecimale a 64 caratteri per la persistenza su database. |
| **T04** | `tests/unit/services/emailService.test.js` | `AC-US01-01`, `AC-US01-05` | **Invio email di verifica**: verifica la corretta composizione del messaggio email con link frontend (`/auth/verify?token=...`) e l'integrazione di un mock transporter per i test automatici. |
| **T05** | `tests/integration/auth/register.test.js` | `AC-US01-01` | **Registrazione valida (Scenario 1)**: `POST /api/auth/register` con dati corretti crea l'utente con `role='citizen'`, `status='pending_verification'`, genera un record `email_verification_tokens` con scadenza a +24h, invia l'email e risponde `201 Created` con payload conforme. |
| **T06** | `tests/integration/auth/register.test.js` | `AC-US01-02` | **Registrazione con payload invalido (Scenario 2)**: `POST /api/auth/register` con dati malformati o deboli risponde `400 Bad Request` con dettagli sui campi; nessun record viene inserito a DB e nessuna email viene inviata. |
| **T07** | `tests/integration/auth/register.test.js` | `AC-US01-03` | **Email o nickname duplicato (Scenario 3)**: `POST /api/auth/register` con email (case-insensitive) o nickname già presente risponde `409 Conflict` con codice `RESOURCE_ALREADY_EXISTS`. |
| **T08** | `tests/integration/auth/verifyEmail.test.js` | `AC-US01-04` | **Attivazione account (Scenario 4)**: `POST /api/auth/verify-email` con token valido promuove lo stato da `pending_verification` ad `active`, imposta il timestamp `consumed_at` e risponde `200 OK`. |
| **T09** | `tests/integration/auth/verifyEmail.test.js` | `AC-US01-05` | **Token non valido o scaduto (Scenario 5)**: `POST /api/auth/verify-email` risponde `400 Bad Request` (`INVALID_TOKEN`) se inesistente o già consumato, o `410 Gone` (`TOKEN_EXPIRED`) se scaduto (> 24h). Lo stato utente resta `pending_verification`. |
| **T10** | `tests/integration/auth/resendVerification.test.js` | `AC-US01-05` | **Reinoltro link verifica (Scenario 6)**: `POST /api/auth/resend-verification` per account pending invalida i token precedenti non consumati, emette un nuovo token valido 24h, invia email e risponde `200 OK`. Se l'email non esiste o è già attiva, risponde `200 OK` generico per anti-enumerazione. |
| **T11** | `tests/integration/auth/googleOAuth.test.js` | `AC-US01-06` | **Redirect Google OAuth2**: `GET /api/auth/google` genera parametro crittografico `state` (salvato in cookie temporaneo anti-CSRF) e risponde `302 Found` con l'URL di autorizzazione Google e scope `openid email profile`. |
| **T12** | `tests/integration/auth/googleOAuth.test.js` | `AC-US01-06` | **Registrazione rapida Google (Scenario 7)**: `GET /api/auth/google/callback` con codice valido crea nuovo utente con `role='citizen'`, `status='active'`, `auth_provider='google'`, `google_id`, nickname univoco generato, imposta cookie `auth_token` e reindirizza `302 Found`. |
| **T13** | `tests/integration/auth/googleOAuth.test.js` | `AC-US01-07` | **Riconciliazione account locale/Google (Scenario 8 e 8b)**: `GET /api/auth/google/callback` con email già presente in `pending_verification` o `active`: se `active`: associa `google_id` e `auth_provider` resta `'local'`; se `pending_verification`: promuove a `active`, imposta `auth_provider='google'`, azzera `password_hash` e invalida i token di verifica pendenti (anti pre-hijacking); in entrambi i casi emette il cookie di sessione. Se l'account esistente ha `role='operator'` il collegamento è rifiutato (redirect `/auth/login?error=operator_sso_not_allowed`, nessun cookie). |
| **T14** | `tests/integration/auth/rateLimit.test.js` | `AC-US01-01`, `RNF13` | **Rate limiting (Scenario 9)**: 6 chiamate consecutive a `POST /api/auth/register` o 4 a `POST /api/auth/resend-verification` entro 15 minuti dallo stesso IP rispondono con `429 Too Many Requests`. |

---

## 2. Elenco Ordinato dei Task di Implementazione

### Fase 0: Setup Iniziale e Scaffolding del Progetto
*Predisposizione dell'ambiente runtime, dipendenze e configurazione database/test.*
- [x] **Task 0.1**: Inizializzare `package.json` con dipendenze di produzione (`express@^5.0.0`, `pg`, `bcrypt`, `jsonwebtoken`, `dotenv`, `express-rate-limit`, `cookie-parser`, `cors`, `nodemailer`, `google-auth-library`) e di sviluppo (`jest`, `supertest`, `eslint`).
- [x] **Task 0.2**: Creare file di configurazione ambiente `.env.example` e loader validato `src/config/env.js`.
- [x] **Task 0.3**: Configurare Jest (`jest.config.js`) e helper di connessione/pulizia DB di test (`tests/helpers/testDb.js`).
- [x] **Task 0.4**: Configurare il pool di connessione PostgreSQL in `src/config/db.js` con driver nativo `pg`.

### Fase 1: Database & Migrazioni DDL
- [x] **Task 1.1**: Creare script SQL `src/db/migrations/001_create_users_and_tokens.sql` (tabelle `users`, `email_verification_tokens`, estensione `pgcrypto`, vincoli `CHECK`, indici lower-case `uq_users_email_lower`, `uq_users_nickname_lower`, indice univoco parziale `uq_users_google_id`).
- [x] **Task 1.2**: Creare runner migrazioni `src/db/migrate.js` per inizializzare il DB sia in sviluppo che nella suite di test.

### Fase 2: Scrittura Test TDD (Fase RED)
- [ ] **Task 2.1**: Creare `tests/unit/validators/authValidators.test.js` (T01).
- [ ] **Task 2.2**: Creare `tests/unit/services/passwordService.test.js` (T02).
- [ ] **Task 2.3**: Creare `tests/unit/services/tokenService.test.js` (T03).
- [ ] **Task 2.4**: Creare `tests/unit/services/emailService.test.js` (T04).
- [ ] **Task 2.5**: Creare `tests/integration/auth/register.test.js` (T05, T06, T07).
- [ ] **Task 2.6**: Creare `tests/integration/auth/verifyEmail.test.js` (T08, T09).
- [ ] **Task 2.7**: Creare `tests/integration/auth/resendVerification.test.js` (T10).
- [ ] **Task 2.8**: Creare `tests/integration/auth/googleOAuth.test.js` (T11, T12, T13).
- [ ] **Task 2.9**: Creare `tests/integration/auth/rateLimit.test.js` (T14).

### Fase 3: Repository Pattern (Accesso Dati con `pg` senza ORM)
- [ ] **Task 3.1**: Creare `src/repositories/userRepository.js` con query parametrizzate:
  - `createUser({ nickname, email, passwordHash, role, status, authProvider, googleId })`
  - `findByEmail(email)` (LOWER case)
  - `findByNickname(nickname)` (LOWER case)
  - `findById(id)`
  - `findByGoogleId(googleId)`
  - `updateStatus(id, status)`
  - `linkGoogleAccount(id, googleId)` (account `active`: associa `google_id`, `auth_provider` invariato)
  - `promotePendingToGoogle(id, googleId)` (transazione: `status='active'`, `auth_provider='google'`, `password_hash=NULL`, `google_id`)
- [ ] **Task 3.2**: Creare `src/repositories/tokenRepository.js`:
  - `createEmailVerificationToken({ userId, tokenHash, expiresAt })`
  - `findValidToken(tokenHash)` (filtro su `consumed_at IS NULL` e check scadenza)
  - `markTokenConsumed(tokenId)`
  - `invalidatePendingTokensForUser(userId)`

### Fase 4: Servizi di Dominio e Logica Applicativa
- [ ] **Task 4.1**: Creare `src/services/passwordService.js` (hashing con bcrypt cost factor 12 e verifica).
- [ ] **Task 4.2**: Creare `src/services/tokenService.js` (generatore token random 32 byte e hashing SHA-256).
- [ ] **Task 4.3**: Creare `src/services/emailService.js` (invio email di conferma con link frontend; supporto mock per test).
- [ ] **Task 4.4**: Creare `src/services/nicknameService.js` (sanificazione e generazione nickname univoco per utenti Google SSO: base sanificata + suffisso casuale a 4 caratteri esadecimali per prevenire collisioni su `uq_users_nickname_lower`).
- [ ] **Task 4.5**: Creare `src/services/googleAuthService.js` (generazione URL autorizzazione con state CSRF, scambio authorization code e recupero profilo utente).
- [ ] **Task 4.6**: Creare `src/services/authService.js` (orchestrazione logica di registrazione locale, verifica token, reinoltro e callback Google SSO con account linking: `active` → `linkGoogleAccount`; `pending_verification` → `promotePendingToGoogle` + `invalidatePendingTokensForUser`).

### Fase 5: Middleware di Validazione, Sicurezza e Rate Limiting
- [ ] **Task 5.1**: Creare `src/middlewares/validationMiddleware.js` (validazione schema e sanitizzazione body per register, verify-email e resend).
- [ ] **Task 5.2**: Creare `src/middlewares/rateLimiterMiddleware.js` (policy rate limit su `/api/auth/register` e `/api/auth/resend-verification`).
- [ ] **Task 5.3**: Creare `src/middlewares/errorHandlerMiddleware.js` (formattazione uniforme risposte di errore JSON `{ success: false, error: { code, message, details } }`).

### Fase 6: Controller e Route Express
- [ ] **Task 6.1**: Creare `src/controllers/authController.js` (`register`, `verifyEmail`, `resendVerification`, `googleRedirect`, `googleCallback`).
- [ ] **Task 6.2**: Creare `src/routes/authRoutes.js` (collegamento route, middleware specifici e controller).
- [ ] **Task 6.3**: Creare `src/app.js` (configurazione Express 5, parser JSON, cookie parser, CORS, router e error handler) e `src/server.js` (avvio server).

### Fase 7: Collaudo e Rifinitura (Fase GREEN & Refactor)
- [ ] **Task 7.1**: Esecuzione della suite completa `npm test` verificando il superamento al 100% di tutti i 14 test (T01 - T14).
- [ ] **Task 7.2**: Verifica finale di conformità non funzionale (protezione anti-enumerazione, cookie HTTP-only `SameSite=Strict`, corretta emissione codici HTTP `201`, `400`, `409`, `410`, `429`).

---

## 3. Matrice delle Dipendenze tra i Task

```
[Fase 0: Setup, Env, DB Pool (Task 0.1 - 0.4)]
                   │
                   ▼
[Fase 1: Migrazioni DDL SQL (Task 1.1 - 1.2)]
                   │
                   ▼
[Fase 2: Suite Test TDD T01 - T14 (Task 2.1 - 2.9)]  <-- RED
                   │
         ┌─────────┴─────────┐
         ▼                   ▼
[Fase 3: Repositories]   [Fase 4: Utility Crypto & Email (Task 4.1 - 4.3)]
 (Task 3.1 - 3.2)            │
         │                   ▼
         │           [Fase 4: Google & Nickname Service (Task 4.4 - 4.5)]
         │                   │
         └─────────┬─────────┘
                   ▼
[Fase 4: AuthService Orchestratore (Task 4.6)]
                   │
                   ▼
[Fase 5: Middleware Validazione, RateLimit, ErrorHandler (Task 5.1 - 5.3)]
                   │
                   ▼
[Fase 6: AuthController, AuthRoutes, App Express (Task 6.1 - 6.3)]
                   │
                   ▼
[Fase 7: Esecuzione Suite Test & Refactor (Task 7.1 - 7.2)] <-- GREEN
```

### Note di Vincolo
- **Task 1.1** richiede il completamento del setup iniziale (**Task 0.1**, **Task 0.4**).
- I test di integrazione (**Task 2.5 - 2.9**) dipendono dal runner DB (**Task 1.2**) e dall'helper test DB (**Task 0.3**).
- **Task 4.6 (`authService.js`)** dipende sia dai repository (**Task 3.1, 3.2**) che dai servizi di supporto crittografico e terze parti (**Task 4.1 - 4.5**).
- **Task 6.1 (`authController.js`)** dipende da **Task 4.6**.
- **Task 6.2 (`authRoutes.js`)** dipende da **Task 6.1**, **Task 5.1** e **Task 5.2**.
- **Task 6.3 (`app.js`)** assembla l'intera catena e richiede completati i task precedenti.
- **Task 7.1** chiude il ciclo TDD con la verifica del passaggio a Green di tutti i test.
