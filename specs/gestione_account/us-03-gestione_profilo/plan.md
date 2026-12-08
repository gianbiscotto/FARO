# Piano di Implementazione: US-03 — Gestione del profilo

- **User Story**: `US-03` (`RF3`, `UC3`, D1 V1.2, Backlog Sprint 1)
- **Specifica di riferimento**: `specs/gestione_account/us-03-gestione_profilo/spec.md`
- **OpenAPI 3.0**: `docs/oas3.yaml` (tag `Gestione Profilo`)
- **Epica**: `specs/gestione_account/intent.md`
- **Metodologia**: Test-Driven Development (TDD) — Scrittura rigorosa dei test prima dell'implementazione (Fase RED -> Fase GREEN -> Refactor)
- **Stack**: Node.js 20+ LTS, Express 5, PostgreSQL 16+ (`pg` driver nativo, Repository Pattern, no ORM), Jest, Supertest

---

## 1. Test da scrivere PRIMA dell'implementazione (TDD) e AC Verificati

I seguenti test unitari e di integrazione devono essere creati ed eseguiti prima dello sviluppo dei rispettivi moduli e componenti, attestando preliminarmente l'esito negativo (**Fase Red**) e, successivamente allo sviluppo, l'esito positivo (**Fase Green**).

| ID Test | File Test | Criterio di Accettazione (AC) e Requisiti | Descrizione dello Scenario e Asserzioni |
|---|---|---|---|
| **T01** | `tests/unit/validators/profileValidators.test.js` | `AC-US03-02`, `AC-US03-03` | **Validazione dati profilo**: verifica il rigetto con codice `VALIDATION_ERROR` (HTTP 400) se:<br>• `nickname` ha lunghezza < 3 o > 30 caratteri;<br>• `nickname` contiene caratteri non ammessi (consentiti solo `[a-zA-Z0-9_-]`);<br>• `preferredLanguage` non appartiene a `['it', 'en', 'de']`;<br>• Nessun campo è specificato nel body di aggiornamento. |
| **T02** | `tests/unit/validators/emailChangeValidators.test.js` | `AC-US03-04` | **Validazione richiesta cambio email**: verifica il fallimento (HTTP 400 `VALIDATION_ERROR`) se:<br>• `newEmail` non rispetta lo standard RFC 5322;<br>• `newEmail` coincide con l'email attuale dell'utente;<br>• `currentPassword` è assente o vuota. |
| **T03** | `tests/unit/services/anonymizationService.test.js` | `AC-US03-07`, `RNF5` | **Generazione dati anonimizzati GDPR**: verifica che la funzione di pseudonimizzazione produca identificativi irreversibili e non correlabili all'anagrafica reale (es. `deleted_<uuid>@deleted.local`, `utente_eliminato_<short_uuid>`) e che ripulisca hash password e legami SSO. |
| **T04** | `tests/unit/services/emailService.test.js` | `AC-US03-04` | **Email di conferma cambio indirizzo**: verifica la corretta composizione dell'email inviata alla nuova casella di posta, contenente il link di attivazione con token temporaneo (`/profile/confirm-email?token=...`). |
| **T05** | `tests/integration/user/getProfile.test.js` | `AC-US03-01` | **Consultazione profilo utente autenticato (Scenario 1)**: `GET /api/user/profile` con sessione attiva valida risponde `200 OK` con DTO (`id`, `nickname`, `email`, `role`, `authProvider`, `preferredLanguage`, `createdAt`, `updatedAt`); non espone mai `password_hash` o token interni. |
| **T06** | `tests/integration/user/getProfile.test.js` | `AC-US03-01` | **Mancata autenticazione (Scenario 2)**: `GET /api/user/profile` con cookie assente o token scaduto/revocato risponde `401 Unauthorized` (`UNAUTHORIZED`). |
| **T07** | `tests/integration/user/updateProfile.test.js` | `AC-US03-02`, `AC-US03-03` | **Aggiornamento nickname e lingua (Scenario 3)**: `PUT /api/user/profile` con dati validi aggiorna i campi a DB, aggiorna `updated_at`, risponde `200 OK` e restituisce il profilo aggiornato. |
| **T08** | `tests/integration/user/updateProfile.test.js` | `AC-US03-02` | **Collisione nickname duplicato (Scenario 4)**: `PUT /api/user/profile` con nickname già appartenente a un altro utente (confronto case-insensitive `LOWER(nickname)`) risponde `409 Conflict` (`NICKNAME_ALREADY_EXISTS`) lasciando invariato il record a DB. |
| **T09** | `tests/integration/user/updateProfile.test.js` | `AC-US03-02`, `AC-US03-03` | **Dati di aggiornamento non validi**: `PUT /api/user/profile` con lingua non ammessa o formato nickname errato risponde `400 Bad Request` (`VALIDATION_ERROR`). |
| **T10** | `tests/integration/user/emailChangeRequest.test.js` | `AC-US03-04` | **Richiesta cambio email valida (Scenario 5)**: `POST /api/user/email/change-request` per utente locale con password corretta inserisce un record in `email_change_requests` (scadenza +24h), invia email alla nuova casella, mantiene inalterata l'email attuale su `users` e risponde `200 OK`. |
| **T11** | `tests/integration/user/emailChangeRequest.test.js` | `AC-US03-04` | **Password attuale errata (Scenario 6)**: `POST /api/user/email/change-request` con `currentPassword` errata risponde `401 Unauthorized` (`INVALID_CREDENTIALS`); nessun token viene generato né email inviata. |
| **T12** | `tests/integration/user/emailChangeRequest.test.js` | `AC-US03-06` | **Blocco cambio email per Google SSO e Operatori (Scenario 7)**: `POST /api/user/email/change-request` invocato da utente con `auth_provider = 'google'` o `role = 'operator'` risponde `403 Forbidden` (`EMAIL_CHANGE_NOT_PERMITTED`). |
| **T13** | `tests/integration/user/emailChangeRequest.test.js` | `AC-US03-04` | **Nuova email già registrata**: `POST /api/user/email/change-request` con indirizzo già esistente a sistema risponde `409 Conflict` (`EMAIL_ALREADY_EXISTS`). |
| **T14** | `tests/integration/user/emailChangeRequest.test.js` | `AC-US03-04`, `RNF13` | **Rate limiting cambio email**: più di 3 richieste di cambio email nell'arco di 1 ora dallo stesso utente ricevono `429 Too Many Requests`. |
| **T15** | `tests/integration/user/emailChangeConfirm.test.js` | `AC-US03-05` | **Conferma cambio email con token valido (Scenario 8)**: `POST /api/user/email/confirm-change` con token valido aggiorna `email` su `users`, imposta `consumed_at` sulla richiesta e risponde `200 OK`. L'endpoint funziona anche senza sessione utente attiva. |
| **T16** | `tests/integration/user/emailChangeConfirm.test.js` | `AC-US03-05` | **Token scaduto o già consumato (Scenario 9)**: `POST /api/user/email/confirm-change` con token scaduto (> 24h) risponde `410 Gone` (`TOKEN_EXPIRED`); con token già consumato o manomesso risponde `400 Bad Request` (`INVALID_TOKEN`). L'email su `users` non viene modificata. |
| **T17** | `tests/integration/user/emailChangeConfirm.test.js` | `AC-US03-05` | **Collisione concorrente in fase di conferma**: se la nuova email è stata registrata da un terzo utente prima del consumo del token, la richiesta di conferma fallisce transazionalmente con `409 Conflict` (`EMAIL_ALREADY_EXISTS`). |
| **T18** | `tests/integration/user/deleteAccount.test.js` | `AC-US03-07` | **Cancellazione account cittadino locale (Scenario 10)**: `DELETE /api/user/account` con password corretta esegue soft delete a DB (`status='deleted'`), pseudonimizza email/nickname, elimina le NoGoZone dell'utente, imposta `author_user_id = NULL` sulle segnalazioni create, cancella il cookie `auth_token` con `Max-Age=0` e risponde `200 OK`. Le tabelle `reports` e `no_go_zones` non esistono ancora in Sprint 1 (introdotte dalle epiche `notifiche` e `nogozone`): il test le crea come stub minimi (`reports(id, author_user_id)`, `no_go_zones(id, user_id)`) nell'helper di test. |
| **T19** | `tests/integration/user/deleteAccount.test.js` | `AC-US03-07` | **Cancellazione account cittadino Google SSO**: `DELETE /api/user/account` per account Google con `confirmationText: "ELIMINA"` esegue l'anonimizzazione e la revoca cookie; con testo errato risponde `400 Bad Request`. |
| **T20** | `tests/integration/user/deleteAccount.test.js` | `AC-US03-06`, `AC-US03-07` | **Divieto cancellazione Operatore Comunale (Scenario 11)**: `DELETE /api/user/account` invocato da un utente con ruolo `operator` risponde `403 Forbidden` (`OPERATION_NOT_ALLOWED`); il profilo operatore resta inalterato. |

---

## 2. Elenco Ordinato dei Task di Implementazione

### Fase 1: Database & Migrazioni DDL
*Estensione dello schema PostgreSQL per accogliere lingua preferita, audit di cancellazione e gestione delle richieste di cambio email.*
- [ ] **Task 1.1**: Creare lo script di migrazione `src/db/migrations/003_profile_and_email_change.sql`:
  - `ALTER TABLE users ADD COLUMN preferred_language VARCHAR(5) NOT NULL DEFAULT 'it'`
  - `ALTER TABLE users ADD COLUMN deleted_at TIMESTAMP WITH TIME ZONE NULL`
  - `ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_status`
  - `ALTER TABLE users ADD CONSTRAINT chk_users_status CHECK (status IN ('pending_verification', 'active', 'suspended', 'deleted'))`
  - `ALTER TABLE users ADD CONSTRAINT chk_users_preferred_language CHECK (preferred_language IN ('it', 'en', 'de'))`
  - `CREATE TABLE email_change_requests (...)` con token hash SHA-256 univoco, timestamp di scadenza e consumo
  - Indici parziali di lookup: `idx_email_change_lookup`, `idx_email_change_user`, `idx_email_change_new_email_lower`
- [ ] **Task 1.2**: Aggiornare `src/db/migrate.js` registrando ed eseguendo la migrazione `003` in sequenza ordinata.

---

### Fase 2: Scrittura Test TDD (Fase RED)
*Tutti i test unitari e di integrazione vengono implementati ed eseguiti prima del codice di produzione, verificandone il fallimento (RED).*
- [ ] **Task 2.1**: Creare `tests/unit/validators/profileValidators.test.js` (T01).
- [ ] **Task 2.2**: Creare `tests/unit/validators/emailChangeValidators.test.js` (T02).
- [ ] **Task 2.3**: Creare `tests/unit/services/anonymizationService.test.js` (T03).
- [ ] **Task 2.4**: Creare `tests/unit/services/emailService.test.js` per cambio email (T04).
- [ ] **Task 2.5**: Creare `tests/integration/user/getProfile.test.js` (T05, T06).
- [ ] **Task 2.6**: Creare `tests/integration/user/updateProfile.test.js` (T07, T08, T09).
- [ ] **Task 2.7**: Creare `tests/integration/user/emailChangeRequest.test.js` (T10, T11, T12, T13, T14).
- [ ] **Task 2.8**: Creare `tests/integration/user/emailChangeConfirm.test.js` (T15, T16, T17).
- [ ] **Task 2.9**: Creare `tests/integration/user/deleteAccount.test.js` (T18, T19, T20) e predisporre in `tests/helpers/testDb.js` gli stub di `reports` e `no_go_zones` (solo ambiente di test, non migrazioni di produzione).

---

### Fase 3: Repository Pattern & Accesso Dati (`pg` nativo senza ORM)
*Estensione dei repository esistenti e creazione del repository per il cambio email.*
- [ ] **Task 3.1**: Estendere `src/repositories/userRepository.js` con i seguenti metodi:
  - `findById(userId)`: estrazione campi profilo sicuri (`id`, `nickname`, `email`, `role`, `auth_provider`, `preferred_language`, `created_at`, `updated_at`, `status`)
  - `updateProfile(userId, { nickname, preferredLanguage })`: aggiornamento anagrafica con refresh timestamp `updated_at`
  - `findByNicknameCaseInsensitive(nickname, excludeUserId)`: verifica univocità nickname escludendo l'utente corrente
  - `findByEmailCaseInsensitive(email, excludeUserId)`: verifica unicità email escludendo l'utente corrente
  - `updateEmail(userId, newEmail)`: aggiornamento effettivo dell'email con vincolo di unicità
  - `softDeleteAndAnonymize(userId, anonymizedData)`: transazione SQL che marca `status = 'deleted'`, anonimizza campi personali, dissocia segnalazioni (`reports.author_user_id = NULL`) e rimuove `no_go_zones` (le query su queste due tabelle sono eseguite solo se esistono, `to_regclass`); non elimina i record di `privacy_consent_audit_logs`
- [ ] **Task 3.2**: Creare `src/repositories/emailChangeRepository.js`:
  - `createRequest({ userId, newEmail, tokenHash, expiresAt })`
  - `findValidByTokenHash(tokenHash)`: ricerca con filtro su `consumed_at IS NULL` ed `expires_at > CURRENT_TIMESTAMP`
  - `markConsumed(requestId)`
  - `invalidatePendingRequestsForUser(userId)`

---

### Fase 4: Servizi di Dominio e Logica Applicativa
*Implementazione delle logiche di business, crittografia e orchestrazione flussi.*
- [ ] **Task 4.1**: Creare `src/services/anonymizationService.js`:
  - Generazione alias univoci non invertibili per `email` e `nickname` post-cancellazione conforme GDPR Art. 17.
- [ ] **Task 4.2**: Estendere `src/services/emailService.js`:
  - Metodo `sendEmailChangeConfirmation(toEmail, confirmationToken)` con template multilingua (IT, EN, DE).
- [ ] **Task 4.3**: Creare `src/services/userService.js`:
  - `getProfile(userId)`: recupero e formattazione DTO profilo
  - `updateProfile(userId, { nickname, preferredLanguage })`: controllo collisioni e salvataggio
  - `requestEmailChange(userId, { newEmail, currentPassword })`: verifica password utente locale, check unicità, emissione token SHA-256 e dispatch email
  - `confirmEmailChange(rawToken)`: convalida transazionale token, check collisione concorrente e aggiornamento email
  - `deleteAccount(userId, { currentPassword, confirmationText })`: controllo permessi (blocco operatori), verifica credenziali/conferma testuale e orchestrazione anonimizzazione/dissociazione

---

### Fase 5: Middleware di Validazione, Sicurezza e Rate Limiting
- [ ] **Task 5.1**: Creare `src/middlewares/profileValidationMiddleware.js`:
  - Validazione schema `UpdateProfileRequest`
  - Validazione schema `RequestEmailChangeRequest`
  - Validazione schema `ConfirmEmailChangeRequest`
  - Validazione schema `DeleteAccountRequest`
- [ ] **Task 5.2**: Creare/estendere `src/middlewares/rateLimiterMiddleware.js`:
  - Policy rate limiting dedicata `emailChangeRateLimiter`: max 3 richieste ogni 60 minuti per utente autenticato.

---

### Fase 6: Controller, Route Express e Integrazione App
- [ ] **Task 6.1**: Creare `src/controllers/userController.js`:
  - Handler per `getProfile`, `updateProfile`, `requestEmailChange`, `confirmEmailChange`, `deleteAccount`.
  - Gestione header `Set-Cookie` per cancellazione cookie di sessione in `deleteAccount`.
- [ ] **Task 6.2**: Creare `src/routes/userRoutes.js`:
  - Definizione endpoint REST `/api/user/*` con aggancio middleware `authMiddleware`, validatori e controller.
- [ ] **Task 6.3**: Registrare `userRoutes` in `src/app.js`:
  - `app.use('/api/user', userRoutes)`

---

### Fase 7: Collaudo, Fase GREEN & Refactor
- [ ] **Task 7.1**: Esecuzione completa suite di test `npm test`: verifica che tutti i 20 test (T01 - T20) passino con esito GREEN.
- [ ] **Task 7.2**: Verifica isolamento IDOR: attestazione che nessuna operazione consenta la modifica di dati o consensi di altri utenti.
- [ ] **Task 7.3**: Verifica allineamento con `docs/oas3.yaml` e criteri di accettazione `AC-US03-01` … `AC-US03-07`.

---

## 3. Matrice delle Dipendenze tra i Task

```
[Fase 1: Migrazione DDL 003 (Task 1.1 - 1.2)]
                  │
                  ▼
[Fase 2: Scrittura Suite Test TDD T01 - T20 (Task 2.1 - 2.9)]  <-- RED
                  │
        ┌─────────┴─────────┐
        ▼                   ▼
[Fase 3: Repositories]   [Fase 4: Anonymization & Email Service]
 (Task 3.1 - 3.2)         (Task 4.1 - 4.2)
        │                   │
        └─────────┬─────────┘
                  ▼
[Fase 4: UserService Orchestratore (Task 4.3)]
                  │
                  ▼
[Fase 5: Middleware Validazione & Rate Limiting (Task 5.1 - 5.2)]
                  │
                  ▼
[Fase 6: Controller & Route Express (Task 6.1 - 6.3)]
                  │
                  ▼
[Fase 7: Esecuzione Suite Test Completa & Refactoring]          <-- GREEN
```
