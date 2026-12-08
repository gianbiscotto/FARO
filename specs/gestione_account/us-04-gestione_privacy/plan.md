# Piano di Implementazione: US-04 — Gestione della privacy e autorizzazione dati

- **User Story**: `US-04` (`RF3`, `UC4`, D1 V1.2, Backlog Sprint 1)
- **Specifica di riferimento**: `specs/gestione_account/us-04-gestione_privacy/spec.md`
- **OpenAPI 3.0**: `docs/oas3.yaml` (tag `Gestione Privacy`)
- **Epica**: `specs/gestione_account/intent.md`
- **Metodologia**: Test-Driven Development (TDD) — Scrittura rigorosa dei test prima dell'implementazione (Fase RED -> Fase GREEN -> Refactor)
- **Stack**: Node.js 20+ LTS, Express 5, PostgreSQL 16+ (`pg` driver nativo, Repository Pattern, no ORM), Jest, Supertest

---

## 1. Test da scrivere PRIMA dell'implementazione (TDD) e AC Verificati

I seguenti test unitari e di integrazione devono essere creati ed eseguiti prima dello sviluppo dei rispettivi moduli e componenti, attestando preliminarmente l'esito negativo (**Fase Red**) e, successivamente allo sviluppo, l'esito positivo (**Fase Green**).

| ID Test | File Test | Criterio di Accettazione (AC) e Requisiti | Descrizione dello Scenario e Asserzioni |
|---|---|---|---|
| **T01** | `tests/unit/validators/privacyValidators.test.js` | `AC-US04-02` | **Validazione payload aggiornamento consensi**: verifica il rigetto con codice HTTP 400 (`VALIDATION_ERROR`) se:<br>• Il body della richiesta è vuoto (`{}`);<br>• Nessuno dei campi ammessi (`consentGps`, `consentAggregateAnalytics`) è presente;<br>• I valori forniti non sono booleani espliciti (es. stringhe `"true"`, numeri `1`, `null`);<br>• Accetta correttamente payload con un solo consenso o entrambi booleani. |
| **T02** | `tests/unit/validators/privacyValidators.test.js` | `AC-US04-06` | **Validazione parametri di paginazione storico**: verifica il rigetto con HTTP 400 (`VALIDATION_ERROR`) su `GET /api/user/privacy-consents/history` se:<br>• `limit` non è un intero o non appartiene all'intervallo `[1, 50]`;<br>• `offset` non è un intero o è `< 0`. |
| **T03** | `tests/unit/services/privacyService.test.js` | `AC-US04-02`, `AC-US04-06`, `RNF5` | **Logica variazioni consensi e audit GDPR**: verifica che il servizio individui accuratamente i soli consensi effettivamente variati rispetto allo stato precedente, calcoli l'hash crittografico SHA-256 dell'indirizzo IP per la minimizzazione e prepari i record di audit immutabili per `privacy_consent_audit_logs`. |
| **T04** | `tests/unit/services/analyticsExclusionService.test.js` | `AC-US04-05`, `RF9`, `RNF5` | **Filtro esclusione analytics comunali**: verifica che gli utenti con `consent_aggregate_analytics = false` vengano categoricamente filtrati e scartati dalle query e dai job di aggregazione territoriale/statistica destinati alla dashboard del Comune di Trento. |
| **T05** | `tests/unit/client/geolocationManager.test.js` | `AC-US04-03`, `AC-US04-04` | **Gerarchia a due porte e gestione runtime GPS (Frontend)**: verifica che:<br>• Se `consentGps = false`, non venga mai invocata `navigator.geolocation.watchPosition`;<br>• Su revoca del consenso a runtime, venga immediatamente invocato `navigator.geolocation.clearWatch()` ed arrestato l'invio di coordinate;<br>• Su diniego del browser (`PERMISSION_DENIED`), venga attivato lo stato di navigazione degradata con selezione manuale del punto di partenza senza alterare lo stato a database. |
| **T06** | `tests/integration/user/getPrivacyConsents.test.js` | `AC-US04-01` | **Consultazione consensi cittadino autenticato (Scenario 1)**: `GET /api/user/privacy-consents` con sessione attiva valida risponde `200 OK` con DTO (`consentGps`, `consentAggregateAnalytics`, `updatedAt`). |
| **T07** | `tests/integration/user/getPrivacyConsents.test.js` | `AC-US04-01` | **Mancata autenticazione (Scenario 2)**: `GET /api/user/privacy-consents` con cookie assente, JWT scaduto o manomesso risponde `401 Unauthorized` (`UNAUTHORIZED`). |
| **T08** | `tests/integration/user/getPrivacyConsents.test.js` | `AC-US04-01`, `AC-US04-06` | **Divieto accesso operatore comunale (Scenario 9)**: `GET /api/user/privacy-consents` invocato da un utente con `role = 'operator'` risponde `403 Forbidden` (`FORBIDDEN_NOT_A_CITIZEN`). |
| **T09** | `tests/integration/user/updatePrivacyConsents.test.js` | `AC-US04-02`, `AC-US04-06` | **Aggiornamento congiunto consensi (Scenario 3)**: `PUT /api/user/privacy-consents` con `{ consentGps: true, consentAggregateAnalytics: true }` aggiorna `user_privacy_consents`, aggiorna `updated_at`, inserisce due righe distinte in `privacy_consent_audit_logs` e risponde `200 OK`. |
| **T10** | `tests/integration/user/updatePrivacyConsents.test.js` | `AC-US04-02` | **Aggiornamento parziale/granulare (Scenario 4)**: `PUT /api/user/privacy-consents` modificando solo uno dei consensi (es. `consentAggregateAnalytics`) preserva il valore preesistente dell'altro, crea una singola riga di audit e risponde `200 OK`. |
| **T11** | `tests/integration/user/updatePrivacyConsents.test.js` | `AC-US04-02` | **Payload non valido o malformato (Scenario 5)**: `PUT /api/user/privacy-consents` con tipi non booleani risponde `400 Bad Request` (`VALIDATION_ERROR`) lasciando invariato lo stato a database. |
| **T12** | `tests/integration/user/updatePrivacyConsents.test.js` | `AC-US04-06` | **Divieto modifica operatore comunale (Scenario 9)**: `PUT /api/user/privacy-consents` invocato da account `operator` risponde `403 Forbidden` (`FORBIDDEN_NOT_A_CITIZEN`). |
| **T13** | `tests/integration/user/updatePrivacyConsents.test.js` | `AC-US04-02`, `RNF13` | **Rate limiting aggiornamento consensi**: più di 20 richieste di modifica nell'arco di 1 minuto dallo stesso utente ricevono `429 Too Many Requests`. |
| **T14** | `tests/integration/user/getPrivacyConsentsHistory.test.js` | `AC-US04-06` | **Consultazione audit trail GDPR Art. 15 (Scenario 10)**: `GET /api/user/privacy-consents/history` restituisce l'elenco cronologico paginato delle variazioni archiviate con `consentType`, `oldValue`, `newValue`, `changedAt` e `total`. |
| **T15** | `tests/integration/user/getPrivacyConsentsHistory.test.js` | `AC-US04-06` | **Protezione endpoint storico consensi**: invocazione di `GET /api/user/privacy-consents/history` senza sessione risponde `401 Unauthorized`; invocazione da parte di un `operator` risponde `403 Forbidden`. |
| **T16** | `tests/integration/user/privacySecurity.test.js` | `AC-US04-01`, `AC-US04-02`, `RNF13` | **Isolamento IDOR e protezione multi-tenant (Scenario 11)**: verifica che tentativi di iniettare identificativi utente tramite query string o header HTTP vengano ignorati; le operazioni operano esclusivamente sull'`userId` estratto dal cookie crittografato della sessione. |
| **T17** | `tests/integration/analytics/analyticsExclusion.test.js` | `AC-US04-05`, `RF9` | **Esclusione end-to-end dalle analisi comunali (Scenario 8)**: verifica che a seguito di `consentAggregateAnalytics = false`, gli itinerari e le metriche generati dall'utente non compaiano nelle viste o nei job analitici aggregati per il Comune. La pipeline analitica reale (RF9) è introdotta da US-21 (Sprint 6): in Sprint 1 il test usa uno schema stub creato nell'helper di test e verifica `analyticsExclusionService` (filtro su `consent_aggregate_analytics`); l'integrazione con la pipeline reale è verificata in US-21. |

---

## 2. Elenco Ordinato dei Task di Implementazione

### Fase 1: Database & Migrazioni DDL
*Estensione dello schema PostgreSQL per accogliere lo stato attivo dei consensi per cittadino, i log immutabili di audit GDPR e il trigger di inizializzazione per Privacy by Default.*
- [ ] **Task 1.1**: Creare lo script di migrazione `src/db/migrations/004_privacy_consents_and_audit.sql`:
  - `CREATE TABLE user_privacy_consents (user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, consent_gps BOOLEAN NOT NULL DEFAULT FALSE, consent_aggregate_analytics BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP)`
  - Indice `CREATE INDEX IF NOT EXISTS idx_privacy_consents_user ON user_privacy_consents (user_id)`
  - `CREATE TABLE privacy_consent_audit_logs (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL, consent_type VARCHAR(50) NOT NULL, old_value BOOLEAN NULL, new_value BOOLEAN NOT NULL, ip_hash VARCHAR(64) NULL, user_agent VARCHAR(255) NULL, changed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP, CONSTRAINT chk_consent_type CHECK (consent_type IN ('gps', 'aggregate_analytics')))`
  - Indici `idx_privacy_audit_user` su `(user_id, changed_at DESC)` e `idx_privacy_audit_type` su `(consent_type, changed_at DESC)`
  - Funzione trigger `initialize_citizen_privacy_consents()` per inserire automaticamente i consensi predefiniti (`FALSE`, `FALSE`) e le registrazioni di audit iniziali alla registrazione di utenti con ruolo `citizen`
  - Trigger `trg_users_init_privacy` su `AFTER INSERT ON users`
- [ ] **Task 1.2**: Aggiornare `src/db/migrate.js` registrando ed eseguendo la migrazione `004` in sequenza ordinata.

---

### Fase 2: Scrittura Test TDD (Fase RED)
*Tutti i test unitari e di integrazione vengono scritti prima dei moduli di produzione, accertando che falliscano per assenza di implementazione (RED).*
- [ ] **Task 2.1**: Creare `tests/unit/validators/privacyValidators.test.js` (T01, T02).
- [ ] **Task 2.2**: Creare `tests/unit/services/privacyService.test.js` (T03).
- [ ] **Task 2.3**: Creare `tests/unit/services/analyticsExclusionService.test.js` (T04).
- [ ] **Task 2.4**: Creare `tests/unit/client/geolocationManager.test.js` (T05).
- [ ] **Task 2.5**: Creare `tests/integration/user/getPrivacyConsents.test.js` (T06, T07, T08).
- [ ] **Task 2.6**: Creare `tests/integration/user/updatePrivacyConsents.test.js` (T09, T10, T11, T12, T13).
- [ ] **Task 2.7**: Creare `tests/integration/user/getPrivacyConsentsHistory.test.js` (T14, T15).
- [ ] **Task 2.8**: Creare `tests/integration/user/privacySecurity.test.js` (T16).
- [ ] **Task 2.9**: Creare `tests/integration/analytics/analyticsExclusion.test.js` (T17), con tabelle stub definite solo nell'helper di test (`tests/helpers/analyticsStubs.js`).

---

### Fase 3: Repository Pattern & Accesso Dati (`pg` nativo senza ORM)
*Implementazione delle query SQL parametrizzate per la lettura, persistenza e tracciamento audit dei consensi.*
- [ ] **Task 3.1**: Creare `src/repositories/privacyRepository.js`:
  - `getConsentsByUserId(userId)`: recupero stato consensi (`consent_gps`, `consent_aggregate_analytics`, `updated_at`)
  - `upsertConsents(client, userId, { consentGps, consentAggregateAnalytics })`: aggiornamento o inserimento dei consensi con aggiornamento di `updated_at = CURRENT_TIMESTAMP`
  - `createAuditLog(client, { userId, consentType, oldValue, newValue, ipHash, userAgent })`: inserimento record immutabile in `privacy_consent_audit_logs`
  - `getAuditLogsByUserId(userId, { limit, offset })`: recupero storico variazioni paginato ordinato per `changed_at DESC`
  - `countAuditLogsByUserId(userId)`: conteggio totale log per calcolo paginazione
- [ ] **Task 3.2**: Aggiornare `src/repositories/userRepository.js`:
  - Garantire l'integrazione o il fallback applicativo per la creazione del record `user_privacy_consents` per utenti creati via seed o test fixture qualora il trigger DB sia disattivato.

---

### Fase 4: Servizi di Dominio e Logica Applicativa
*Implementazione delle logiche di business, pseudonimizzazione IP e gestione runtime GPS.*
- [ ] **Task 4.1**: Creare `src/services/privacyService.js`:
  - `getConsents(userId)`: estrazione consensi e formattazione DTO camelCase (`consentGps`, `consentAggregateAnalytics`, `updatedAt`)
  - `updateConsents(userId, updateData, clientMetadata)`: orchestrazione transazionale con `pg.PoolClient` (BEGIN / COMMIT / ROLLBACK):
    - Lettura dello stato attuale dei consensi
    - Determinazione delle variazioni effettive per `consentGps` e `consentAggregateAnalytics`
    - Aggiornamento della tabella `user_privacy_consents`
    - Calcolo dell'hash crittografico SHA-256 dell'indirizzo IP del client (`crypto.createHash('sha256').update(ip).digest('hex')`)
    - Inserimento dei record corrispondenti in `privacy_consent_audit_logs`
    - Restituzione del DTO aggiornato
  - `getConsentsHistory(userId, { limit, offset })`: estrazione paginata e mappatura DTO storico (`id`, `consentType`, `oldValue`, `newValue`, `changedAt`)
- [ ] **Task 4.2**: Creare `src/services/analyticsExclusionService.js`:
  - `isUserExcludedFromAnalytics(userId)`: verifica se l'utente ha disattivato il consenso statistico
  - `filterDatasetForAnalytics(records)`: filtro per escludere record di utenti dissenzienti dalle aggregazioni della mobilità comunale (`RF9`)
- [ ] **Task 4.3**: Creare il modulo frontend `public/js/services/geolocationManager.js`:
  - Implementazione della gerarchia a due porte (AND logico):
    - Se `consentGps === false`, arresta o non avvia la geolocalizzazione HTML5
    - Se `consentGps === true`, richiede il permesso al browser e avvia `navigator.geolocation.watchPosition`
    - Su revoca a runtime (`consentGps` passa a `false`), invoca `navigator.geolocation.clearWatch()` ed emette evento di disattivazione
    - Su diniego o errore browser (`PERMISSION_DENIED`), attiva la modalità degradata con punto di partenza manuale preservando il consenso applicativo

---

### Fase 5: Middleware di Validazione, Sicurezza e Rate Limiting
*Validazione schemi JSON, controllo RBAC e protezione anti-abuso.*
- [ ] **Task 5.1**: Creare `src/middlewares/privacyValidationMiddleware.js`:
  - `validateUpdatePrivacyConsents`: convalida che il body non sia vuoto, contenga almeno uno tra `consentGps` o `consentAggregateAnalytics` e che tutti i valori presenti siano booleani espliciti (`typeof val === 'boolean'`)
  - `validatePrivacyHistoryQuery`: convalida e normalizzazione dei parametri query `limit` (default 20, intero 1-50) e `offset` (default 0, intero >= 0)
- [ ] **Task 5.2**: Creare o estendere `src/middlewares/rbacMiddleware.js`:
  - `requireCitizenRole`: verifica che `req.user.role === 'citizen'`; restituisce `403 Forbidden` (`FORBIDDEN_NOT_A_CITIZEN`) in caso di ruolo operatore comunale o differente
- [ ] **Task 5.3**: Estendere `src/middlewares/rateLimiterMiddleware.js`:
  - Configurazione `privacyConsentsRateLimiter`: max 20 richieste al minuto per utente autenticato su `PUT /api/user/privacy-consents` (`429 Too Many Requests`)

---

### Fase 6: Controller, Route Express e Integrazione App
*Esposizione degli endpoint REST conformi alle specifiche OpenAPI 3.0.*
- [ ] **Task 6.1**: Creare `src/controllers/privacyController.js`:
  - `getPrivacyConsents`: recupera e restituisce i consensi attivi
  - `updatePrivacyConsents`: estrae IP e user agent dalla richiesta, invoca il service e restituisce l'esito
  - `getPrivacyConsentsHistory`: estrae parametri di paginazione e restituisce lo storico
- [ ] **Task 6.2**: Creare `src/routes/privacyRoutes.js`:
  - `GET /` collegato ad `authMiddleware`, `requireCitizenRole`, `privacyController.getPrivacyConsents`
  - `PUT /` collegato ad `authMiddleware`, `requireCitizenRole`, `privacyConsentsRateLimiter`, `validateUpdatePrivacyConsents`, `privacyController.updatePrivacyConsents`
  - `GET /history` collegato ad `authMiddleware`, `requireCitizenRole`, `validatePrivacyHistoryQuery`, `privacyController.getPrivacyConsentsHistory`
- [ ] **Task 6.3**: Registrare le route privacy in `src/routes/userRoutes.js` (o montaggio in `src/app.js` sotto `/api/user/privacy-consents`).

---

### Fase 7: Collaudo, Fase GREEN & Refactor
- [ ] **Task 7.1**: Esecuzione della suite completa `npm test` verificando il superamento di tutti i 17 test (T01 - T17) con esito GREEN.
- [ ] **Task 7.2**: Verifica isolamento IDOR e conformità GDPR: certificazione che nessun parametro client consenta l'accesso o l'alterazione di consensi altrui e che l'IP sia sempre pseudonimizzato.
- [ ] **Task 7.3**: Verifica allineamento con `docs/oas3.yaml` (tag `Gestione Privacy`) e soddisfacimento completo di `AC-US04-01` … `AC-US04-06`.

---

## 3. Matrice delle Dipendenze tra i Task

```
[Fase 1: Migrazione DDL 004 (Task 1.1 - 1.2)]
                  │
                  ▼
[Fase 2: Scrittura Suite Test TDD T01 - T17 (Task 2.1 - 2.9)]  <-- RED
                  │
        ┌─────────┴─────────┐
        ▼                   ▼
[Fase 3: Repository Pattern]  [Fase 4: Geolocation & Analytics Services]
  (Task 3.1 - 3.2)              (Task 4.2 - 4.3)
        │                             │
        └─────────────┬───────────────┘
                      ▼
[Fase 4: PrivacyService Orchestratore (Task 4.1)]
                      │
                      ▼
[Fase 5: Middleware Validazione, RBAC & Rate Limiting (Task 5.1 - 5.3)]
                      │
                      ▼
[Fase 6: Controller & Route Express (Task 6.1 - 6.3)]
                      │
                      ▼
[Fase 7: Esecuzione Suite Test Completa & Refactoring]          <-- GREEN
```
