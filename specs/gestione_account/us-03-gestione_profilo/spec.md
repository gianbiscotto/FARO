# Specifica Tecnica: US-03 — Gestione del profilo

## 1. Informazioni Generali

- **Epica**: `gestione_account` (`specs/gestione_account/intent.md`)
- **User Story**: `US-03` (`RF3`, `UC3`, D1 V1.2, Backlog Sprint 1)
- **Titolo**: Gestione del profilo
- **Attori Coinvolti**:
  - `Utente registrato (Cittadino)`: consulta i propri dati, aggiorna nickname, lingua preferita o email, oppure richiede l'eliminazione dell'account.
  - `Operatore comunale`: consulta il profilo e aggiorna la lingua preferita (email e credenziali istituzionali vincolate da policy di amministrazione).
  - `Sistema di Notifica Email`: recapita il link con token di verifica al nuovo indirizzo in caso di cambio email.
- **Obiettivo**: Consentire agli utenti autenticati di consultare e mantenere aggiornati i propri dati anagrafici e preferenze (nickname, lingua, email per account locali) garantendo l'integrità dei dati, l'unicità dei campi identificativi e la protezione contro abusi o manomissioni attraverso flussi verificati e nel rispetto del diritto all'oblio (GDPR Art. 17).

---

## 2. Criteri di Accettazione Dettagliati (AC-US03)

- **`AC-US03-01` (Consultazione dei dati del profilo)**:
  - L'utente con sessione autenticata valida (`auth_token` HTTP-only) può accedere in lettura ai propri dati anagrafici e di configurazione: `id`, `nickname`, `email`, `role`, `auth_provider`, `preferred_language`, `created_at`, `updated_at`.
  - Non vengono mai esposti campi riservati interni quali `password_hash`, salt o token di verifica.
  - Tentativi di accesso non autenticati o con token non valido restituiscono `401 Unauthorized`.
- **`AC-US03-02` (Modifica del nickname e validazione unicità)**:
  - L'utente può modificare il proprio `nickname`.
  - Il sistema valida che il nickname abbia una lunghezza compresa tra 3 e 30 caratteri e contenga esclusivamente caratteri alfanumerici, trattino (`-`) e underscore (`_`).
  - Il nickname deve essere univoco nel database con confronto case-insensitive (`LOWER(nickname)`). In caso di collisione con un utente esistente, il sistema risponde con `409 Conflict`.
- **`AC-US03-03` (Modifica lingua preferita)**:
  - L'utente può aggiornare la propria lingua preferita scegliendo tra i codici ISO supportati: `it` (italiano), `en` (inglese), `de` (tedesco).
  - Il valore viene validato e salvato nel campo `preferred_language`; la risposta restituisce il nuovo stato e aggiorna le comunicazioni e la localizzazione del client.
- **`AC-US03-04` (Richiesta di cambio email con verifica password e token temporaneo)**:
  - Per gli utenti registrati con credenziali locali (`auth_provider = 'local'`), la modifica dell'indirizzo email richiede l'inserimento della `currentPassword` e della `newEmail`.
  - Il sistema verifica che la password attuale sia corretta e che `newEmail` sia formalmente valida (RFC 5322), diversa dall'email attuale e non già registrata o associata a un altro account (controllo case-insensitive).
  - Se i controlli sono superati, il sistema non aggiorna immediatamente l'email su `users`, ma crea un record in `email_change_requests` con un token crittografico temporaneo (validità 24 ore) e invia una mail al **nuovo** indirizzo contenente il link di conferma.
  - L'indirizzo email originario rimane pienamente operativo per l'accesso e le notifiche fino al completamento della verifica.
- **`AC-US03-05` (Conferma cambio email tramite token)**:
  - L'apertura del link o l'invio del token di verifica valido e non scaduto (entro 24 ore) attiva la nuova email su `users`, consuma il token e invalida le eventuali richieste concorrenti dell'utente.
  - Se il token è errato, manomesso o già consumato, il sistema risponde con `400 Bad Request`.
  - Se il token è scaduto, risponde con `410 Gone`.
  - Se, nell'intervallo tra la richiesta e la conferma, la `newEmail` è stata occupata da un altro utente, il sistema rifiuta la conferma con `409 Conflict` e annulla la richiesta.
- **`AC-US03-06` (Vincoli per utenti Google SSO ed Operatori)**:
  - Per gli utenti con `auth_provider = 'google'`, la modifica dell'indirizzo email tramite API locale è interdetta (`403 Forbidden` con codice `EMAIL_CHANGE_NOT_PERMITTED`), in quanto l'identità e l'indirizzo sono federati da Google Identity.
  - Per gli utenti con ruolo `operator`, la modifica dell'email è interdetta via self-service (`403 Forbidden`, codice `EMAIL_CHANGE_NOT_PERMITTED`) e riservata alle procedure amministrative del Comune.
- **`AC-US03-07` (Cancellazione account e Diritto all'Oblio - GDPR Art. 17)**:
  - L'utente registrato (cittadino) può richiedere l'eliminazione permanente del proprio account.
  - Per gli account locali è obbligatoria la verifica della `currentPassword`; per gli account Google SSO è richiesta la conferma testuale esplicita `confirmationText: "ELIMINA"` (non è prevista una re-autenticazione OAuth). L'operazione non è consentita agli operatori (`403 OPERATION_NOT_ALLOWED`).
  - Il sistema esegue una cancellazione logica con anonimizzazione irreversibile: lo stato passa a `deleted`, i campi `email`, `nickname`, `password_hash`, `google_id` vengono pseudonimizzati/sovrascritti, le NoGoZone personali vengono eliminate fisicamente e le segnalazioni storiche create dall'utente vengono dissociate (`author_user_id = NULL`), mantenendone il valore informativo per la sicurezza stradale collettiva.
  - Il cookie di sessione `auth_token` viene revocato e cancellato con `Max-Age=0`.

---

## 3. Endpoint Coinvolti

### 3.1. `GET /api/user/profile`
Restituisce i dati del profilo dell'utente autenticato.

- **Metodo**: `GET`
- **Path**: `/api/user/profile`
- **Autenticazione Richiesta**: Sì (Cookie HTTP-only `auth_token`, ruolo `citizen` o `operator`, stato `active`).
- **Rate Limiting**: Nessun limite specifico (soggetto a rate limiting globale API).
- **Request Headers**: Nessuno specifico.
- **Risposte HTTP**:
  - **`200 OK`**: Dati del profilo recuperati con successo.
    ```json
    {
      "success": true,
      "data": {
        "user": {
          "id": "d290f1ee-6c54-4b01-90e6-d701748f0851",
          "nickname": "mario_rossi",
          "email": "mario.rossi@example.com",
          "role": "citizen",
          "authProvider": "local",
          "preferredLanguage": "it",
          "createdAt": "2026-03-01T10:00:00.000Z",
          "updatedAt": "2026-03-05T14:30:00.000Z"
        }
      }
    }
    ```
  - **`401 Unauthorized`**: Cookie assente, token JWT scaduto, malformato o con firma non valida.
    ```json
    {
      "success": false,
      "error": {
        "code": "UNAUTHORIZED",
        "message": "Sessione non valida o scaduta. Effettuare nuovamente l'accesso."
      }
    }
    ```
  - **`403 Forbidden`**: Account in stato `pending_verification`, `suspended`, `deleted` o operatore con cambio password obbligatorio pendente.
    ```json
    {
      "success": false,
      "error": {
        "code": "FORBIDDEN",
        "message": "Accesso al profilo non consentito per lo stato attuale dell'account."
      }
    }
    ```

---

### 3.2. `PUT /api/user/profile`
Aggiorna i campi anagrafici e di configurazione consentiti (nickname e lingua preferita).

- **Metodo**: `PUT`
- **Path**: `/api/user/profile`
- **Autenticazione Richiesta**: Sì (Cookie HTTP-only `auth_token`).
- **Rate Limiting**: Max 10 richieste al minuto per utente.
- **Request Body**:
  ```json
  {
    "nickname": "mario_trentino",
    "preferredLanguage": "en"
  }
  ```
- **Regole di Validazione**:
  - `nickname` (opzionale se non modificato): stringa tra 3 e 30 caratteri, regex `^[a-zA-Z0-9_-]{3,30}$`.
  - `preferredLanguage` (opzionale se non modificato): enum `["it", "en", "de"]`.
  - Almeno uno dei due campi deve essere fornito nel corpo della richiesta.
- **Risposte HTTP**:
  - **`200 OK`**: Profilo aggiornato con successo.
    ```json
    {
      "success": true,
      "message": "Profilo aggiornato con successo.",
      "data": {
        "user": {
          "id": "d290f1ee-6c54-4b01-90e6-d701748f0851",
          "nickname": "mario_trentino",
          "email": "mario.rossi@example.com",
          "role": "citizen",
          "authProvider": "local",
          "preferredLanguage": "en",
          "updatedAt": "2026-12-05T10:15:00.000Z"
        }
      }
    }
    ```
  - **`400 Bad Request`**: Dati non validi (formato nickname errato o lingua non supportata).
    ```json
    {
      "success": false,
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "I dati inviati non sono validi.",
        "details": [
          { "field": "nickname", "message": "Il nickname deve contenere tra 3 e 30 caratteri alfanumerici, trattino o underscore." }
        ]
      }
    }
    ```
  - **`401 Unauthorized`**: Cookie assente o sessione scaduta.
  - **`409 Conflict`**: Nickname già assegnato a un altro utente a sistema.
    ```json
    {
      "success": false,
      "error": {
        "code": "NICKNAME_ALREADY_EXISTS",
        "message": "Il nickname specificato è già in uso da un altro utente."
      }
    }
    ```

---

### 3.3. `POST /api/user/email/change-request`
Avvia la procedura di modifica dell'indirizzo email per gli account locali, inviando un link di verifica alla nuova email.

- **Metodo**: `POST`
- **Path**: `/api/user/email/change-request`
- **Autenticazione Richiesta**: Sì (Cookie HTTP-only `auth_token`).
- **Rate Limiting**: Max 3 richieste all'ora per utente (`429 Too Many Requests`).
- **Request Body**:
  ```json
  {
    "newEmail": "nuova.email@example.com",
    "currentPassword": "Password123!"
  }
  ```
- **Risposte HTTP**:
  - **`200 OK`**: Richiesta accolta, email di verifica generata e inviata al nuovo indirizzo.
    ```json
    {
      "success": true,
      "message": "Abbiamo inviato un link di conferma al tuo nuovo indirizzo email. Clicca sul link per confermare la modifica."
    }
    ```
  - **`400 Bad Request`**: Formato email non valido o nuova email identica a quella corrente.
    ```json
    {
      "success": false,
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "Il nuovo indirizzo email non può coincidere con quello attuale o il formato non è valido."
      }
    }
    ```
  - **`401 Unauthorized`**: Password attuale non corretta.
    ```json
    {
      "success": false,
      "error": {
        "code": "INVALID_CREDENTIALS",
        "message": "La password attuale inserita non è corretta."
      }
    }
    ```
  - **`403 Forbidden`**: Tentativo di cambio email da parte di utente con provider Google SSO o operatore.
    ```json
    {
      "success": false,
      "error": {
        "code": "EMAIL_CHANGE_NOT_PERMITTED",
        "message": "La modifica dell'email non è consentita per gli account gestiti tramite Google o con ruolo operatore."
      }
    }
    ```
  - **`409 Conflict`**: L'indirizzo `newEmail` è già associato a un altro account attivo o pendente.
    ```json
    {
      "success": false,
      "error": {
        "code": "EMAIL_ALREADY_EXISTS",
        "message": "L'indirizzo email inserito è già utilizzato da un altro account."
      }
    }
    ```
  - **`429 Too Many Requests`**: Superato il numero massimo di richieste di cambio email consentite nell'ora.

---

### 3.4. `POST /api/user/email/confirm-change`
Convalida il token crittografico ricevuto via email e aggiorna l'indirizzo email associato all'account.

- **Metodo**: `POST`
- **Path**: `/api/user/email/confirm-change`
- **Autenticazione Richiesta**: Nessuna (il possesso del token monouso sicuro a 256-bit comprova l'accesso alla casella email destinataria).
- **Request Body**:
  ```json
  {
    "token": "a1f8c3e29bd8471203914801e09cda81..."
  }
  ```
- **Risposte HTTP**:
  - **`200 OK`**: Modifica confermata con successo.
    ```json
    {
      "success": true,
      "message": "Indirizzo email aggiornato con successo.",
      "data": {
        "email": "nuova.email@example.com"
      }
    }
    ```
  - **`400 Bad Request`**: Token assente, malformato o già utilizzato.
    ```json
    {
      "success": false,
      "error": {
        "code": "INVALID_TOKEN",
        "message": "Il token di verifica è non valido o è già stato utilizzato."
      }
    }
    ```
  - **`409 Conflict`**: L'indirizzo email è stato registrato da un altro utente nell'intervallo temporale tra richiesta e conferma.
    ```json
    {
      "success": false,
      "error": {
        "code": "EMAIL_ALREADY_EXISTS",
        "message": "Impossibile completare il cambio email: l'indirizzo risulta già associato a un altro utente."
      }
    }
    ```
  - **`410 Gone`**: Token scaduto (durata > 24 ore).
    ```json
    {
      "success": false,
      "error": {
        "code": "TOKEN_EXPIRED",
        "message": "Il link di verifica è scaduto. Richiedi un nuovo cambio email dal tuo profilo."
      }
    }
    ```

---

### 3.5. `DELETE /api/user/account`
Elimina in modo sicuro e irreversibile l'account dell'utente corrente (Diritto all'Oblio - GDPR Art. 17).

- **Metodo**: `DELETE`
- **Path**: `/api/user/account`
- **Autenticazione Richiesta**: Sì (Cookie HTTP-only `auth_token`).
- **Request Body**:
  - Per utenti `local`:
    ```json
    {
      "currentPassword": "Password123!"
    }
    ```
  - Per utenti `google`:
    ```json
    {
      "confirmationText": "ELIMINA"
    }
    ```
- **Risposte HTTP**:
  - **`200 OK`**: Account eliminato con successo.
    - Header di risposta: `Set-Cookie: auth_token=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`
    ```json
    {
      "success": true,
      "message": "Il tuo account e i dati personali associati sono stati eliminati con successo in conformità al GDPR."
    }
    ```
  - **`400 Bad Request`**: Dati di conferma mancanti o non conformi.
    ```json
    {
      "success": false,
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "Dati di conferma eliminazione mancanti o non corretti."
      }
    }
    ```
  - **`401 Unauthorized`**: Password attuale errata o sessione non valida.
    ```json
    {
      "success": false,
      "error": {
        "code": "INVALID_CREDENTIALS",
        "message": "La password inserita non è corretta. Impossibile procedere con l'eliminazione."
      }
    }
    ```
  - **`403 Forbidden`**: Tentativo di auto-cancellazione da parte di un account con ruolo `operator`.
    ```json
    {
      "success": false,
      "error": {
        "code": "OPERATION_NOT_ALLOWED",
        "message": "Gli account operatori comunali non possono essere eliminati in modalità self-service."
      }
    }
    ```

---

## 4. Modifiche al Modello Dati

Le modifiche si integrano con lo schema database definito in `US-01` (`specs/autenticazione/us-01-registrazione/spec.md`).

### 4.1. Modifiche alla Tabella Esistente `users`

1. **Aggiunta Colonna `preferred_language`**:
   - `preferred_language VARCHAR(5) NOT NULL DEFAULT 'it'`
   - Vincolo check: `CONSTRAINT chk_users_preferred_language CHECK (preferred_language IN ('it', 'en', 'de'))`
2. **Aggiornamento Vincolo di Stato `chk_users_status`**:
   - Estensione dello stato per contemplare `'deleted'`:
     `CONSTRAINT chk_users_status CHECK (status IN ('pending_verification', 'active', 'suspended', 'deleted'))`
3. **Aggiunta Colonna per Audit di Cancellazione `deleted_at`**:
   - `deleted_at TIMESTAMP WITH TIME ZONE NULL`

```sql
-- Migrazione per la tabella users
ALTER TABLE users 
    ADD COLUMN IF NOT EXISTS preferred_language VARCHAR(5) NOT NULL DEFAULT 'it',
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE NULL;

-- Aggiornamento del vincolo check su status
ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_status;
ALTER TABLE users ADD CONSTRAINT chk_users_status 
    CHECK (status IN ('pending_verification', 'active', 'suspended', 'deleted'));

-- Vincolo su preferred_language
ALTER TABLE users DROP CONSTRAINT IF EXISTS chk_users_preferred_language;
ALTER TABLE users ADD CONSTRAINT chk_users_preferred_language 
    CHECK (preferred_language IN ('it', 'en', 'de'));
```

### 4.2. Nuova Tabella `email_change_requests`

Tabella deputata a tracciare le richieste di modifica email in corso, memorizzando il token con hashing crittografico unidirezionale SHA-256 e durata di validità prefissata a 24 ore.

```sql
CREATE TABLE IF NOT EXISTS email_change_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    new_email VARCHAR(255) NOT NULL,
    token_hash VARCHAR(64) NOT NULL, -- Hash crittografico SHA-256 del token trasmesso via email
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    consumed_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_email_change_token_hash UNIQUE (token_hash)
);

-- Indici di ricerca ed efficienza lookup
CREATE INDEX IF NOT EXISTS idx_email_change_user ON email_change_requests (user_id);
CREATE INDEX IF NOT EXISTS idx_email_change_lookup 
    ON email_change_requests (token_hash, expires_at) 
    WHERE consumed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_email_change_new_email_lower 
    ON email_change_requests (LOWER(new_email)) 
    WHERE consumed_at IS NULL;
```

### 4.3. Regole di Anonimizzazione su Eliminazione Account (Diritto all'Oblio)

Quando un record `users` viene eliminato (`DELETE /api/user/account`):
1. Lo stato dell'utente viene aggiornato a `status = 'deleted'`.
2. I dati identificativi personali vengono sovrascritti:
   - `email = 'deleted_' || id || '@deleted.local'`
   - `nickname = 'utente_eliminato_' || SUBSTRING(id::text, 1, 8)`
   - `password_hash = NULL`
   - `google_id = NULL`
   - `deleted_at = CURRENT_TIMESTAMP`
3. Le NoGoZone personali (`user_id = <id>`) vengono eliminate fisicamente.
4. Le segnalazioni create dall'utente mantengono la propria validità urbanistica ma l'identità dell'autore viene dissociata impostando `author_user_id = NULL`.
5. I record di `privacy_consent_audit_logs` dell'utente non vengono eliminati: restano collegati all'identificativo pseudonimizzato e sono conservati per 24 mesi (US-04, `AC-US04-06`).

---

## 5. Scenari Given-When-Then (BDD / Gherkin)

### Scenario 1: Consultazione profilo con sessione attiva valida
- **Riferimento AC**: `AC-US03-01`
- **Given** un utente autenticato con ruolo `"citizen"`, id `"d290f1ee-6c54-4b01-90e6-d701748f0851"`, email `"mario.rossi@example.com"`, lingua `"it"` e stato `"active"`
- **When** invia una richiesta `GET /api/user/profile` con cookie `auth_token` valido
- **Then** il sistema risponde con status HTTP `200 OK`
- **And** il corpo della risposta contiene i campi `nickname`, `email`, `role`, `authProvider`, `preferredLanguage`, `createdAt`
- **And** non sono presenti campi sensibili come `password_hash` o token interni.

---

### Scenario 2: Tentativo di consultazione profilo non autenticato
- **Riferimento AC**: `AC-US03-01`
- **Given** un utente non autenticato o con cookie `auth_token` assente
- **When** invia una richiesta `GET /api/user/profile`
- **Then** il sistema risponde con status HTTP `401 Unauthorized`
- **And** il corpo della risposta contiene il codice errore `"UNAUTHORIZED"`.

---

### Scenario 3: Aggiornamento con successo di nickname e lingua preferita
- **Riferimento AC**: `AC-US03-02`, `AC-US03-03`
- **Given** un utente autenticato con nickname attuale `"mario_rossi"`
- **And** il nickname `"mario_trento"` non è utilizzato da nessun altro utente a sistema
- **When** invia una richiesta `PUT /api/user/profile` con payload:
  ```json
  {
    "nickname": "mario_trento",
    "preferredLanguage": "de"
  }
  ```
- **Then** il sistema risponde con status HTTP `200 OK`
- **And** a database il record utente presenta `nickname = 'mario_trento'` e `preferred_language = 'de'`
- **And** il timestamp `updated_at` risulta aggiornato.

---

### Scenario 4: Aggiornamento nickname fallito per collisione (Case-Insensitive)
- **Riferimento AC**: `AC-US03-02`
- **Given** un utente esistente a sistema con nickname `"Chiara_Rovereto"`
- **And** un altro utente autenticato con nickname `"mario_rossi"`
- **When** l'utente autenticato invia una richiesta `PUT /api/user/profile` con payload:
  ```json
  {
    "nickname": "chiara_rovereto"
  }
  ```
- **Then** il sistema risponde con status HTTP `409 Conflict`
- **And** il codice di errore restituito è `"NICKNAME_ALREADY_EXISTS"`
- **And** il nickname dell'utente rimane invariato a database.

---

### Scenario 5: Richiesta di cambio email con dati validi per utente locale
- **Riferimento AC**: `AC-US03-04`
- **Given** un utente registrato con provider `"local"`, email `"vecchia@example.com"` e password `"Corretta123!"`
- **And** l'indirizzo `"nuova@example.com"` non appartiene a nessun altro utente
- **When** invia una richiesta `POST /api/user/email/change-request` con payload:
  ```json
  {
    "newEmail": "nuova@example.com",
    "currentPassword": "Corretta123!"
  }
  ```
- **Then** il sistema risponde con status HTTP `200 OK`
- **And** viene creata una riga in `email_change_requests` associata all'utente con scadenza a +24 ore
- **And** l'indirizzo email nella tabella `users` rimane `"vecchia@example.com"`
- **And** viene simulato/inviato un messaggio email a `"nuova@example.com"` contenente il token di conferma.

---

### Scenario 6: Richiesta di cambio email con password attuale errata
- **Riferimento AC**: `AC-US03-04`
- **Given** un utente registrato localmente con password `"Corretta123!"`
- **When** invia una richiesta `POST /api/user/email/change-request` con `currentPassword` `"Sbagliata999!"`
- **Then** il sistema risponde con status HTTP `401 Unauthorized`
- **And** il codice di errore è `"INVALID_CREDENTIALS"`
- **And** nessuna richiesta o token viene inserito in `email_change_requests`.

---

### Scenario 7: Rifiuto cambio email per utente autenticato con Google SSO
- **Riferimento AC**: `AC-US03-06`
- **Given** un utente registrato con provider federato `"google"`
- **When** invia una richiesta `POST /api/user/email/change-request` con qualsiasi payload
- **Then** il sistema risponde con status HTTP `403 Forbidden`
- **And** il codice di errore è `"EMAIL_CHANGE_NOT_PERMITTED"`.

---

### Scenario 8: Conferma cambio email con token valido e non scaduto
- **Riferimento AC**: `AC-US03-05`
- **Given** una richiesta di cambio email pendente per l'utente `"d290f1ee-6c54-4b01-90e6-d701748f0851"` verso `"nuova@example.com"` con token valido non consumato
- **When** viene inviata una richiesta `POST /api/user/email/confirm-change` con il token generato
- **Then** il sistema risponde con status HTTP `200 OK`
- **And** la tabella `users` aggiorna il campo `email` al valore `"nuova@example.com"` per l'utente corrispondente
- **And** il record in `email_change_requests` registra `consumed_at = CURRENT_TIMESTAMP`.

---

### Scenario 9: Tentativo di conferma cambio email con token scaduto (> 24 ore)
- **Riferimento AC**: `AC-US03-05`
- **Given** una richiesta di cambio email creata più di 24 ore fa con `expires_at < CURRENT_TIMESTAMP`
- **When** viene inviata la richiesta `POST /api/user/email/confirm-change` con quel token
- **Then** il sistema risponde con status HTTP `410 Gone`
- **And** il codice di errore è `"TOKEN_EXPIRED"`
- **And** l'indirizzo email dell'utente su `users` non viene modificato.

---

### Scenario 10: Eliminazione account (Diritto all'Oblio) per utente locale
- **Riferimento AC**: `AC-US03-07`
- **Given** un cittadino autenticato con credenziali locali, password `"Password123!"`, avente 2 NoGoZone e 3 segnalazioni attive
- **When** invia una richiesta `DELETE /api/user/account` con payload:
  ```json
  {
    "currentPassword": "Password123!"
  }
  ```
- **Then** il sistema risponde con status HTTP `200 OK`
- **And** la risposta include l'header `Set-Cookie` per cancellare il cookie `auth_token` con `Max-Age=0`
- **And** il record utente ha `status = 'deleted'`, `password_hash = NULL`, e campi anagrafici pseudonimizzati
- **And** le 2 NoGoZone dell'utente risultano eliminate da database
- **And** le 3 segnalazioni hanno `author_user_id = NULL` e rimangono visibili sulla mappa.

---

### Scenario 11: Tentativo di eliminazione account da parte di un operatore comunale
- **Riferimento AC**: `AC-US03-06`, `AC-US03-07`
- **Given** un utente autenticato con ruolo `"operator"`
- **When** invia una richiesta `DELETE /api/user/account` con password valida
- **Then** il sistema risponde con status HTTP `403 Forbidden`
- **And** il codice di errore restituito è `"OPERATION_NOT_ALLOWED"`
- **And** il profilo dell'operatore rimane intatto.

---

## 6. Aree di Concern e Decisioni Aperte

Di seguito vengono evidenziati i vincoli, le possibili ambiguità e i punti architetturali che richiedono attenzione prima della fase di implementazione:

1. **Rapporto tra `/api/auth/me` e `/api/user/profile`**:
   - **Ambito**: In `autenticazione` (US-02) è stato definito `/api/auth/me` per l'introspezione rapida di sessione (`id`, `nickname`, `email`, `role`, `status`, `authProvider`). In questa specifica (US-03) è stato introdotto `/api/user/profile` per i dettagli completi (`preferredLanguage`, `authProvider`, date di creazione).
   - **Punto di decisione**: Mantenere i due endpoint distinti (raccomandato per separazione delle responsabilità: auth middleware vs domain profile) oppure unificare la risposta di `/api/auth/me` includendo `preferredLanguage` e `authProvider`?
   - **Impatto**: Se unificati, si evita duplicazione di chiamate al bootstrap dell'app frontend.

2. **Autenticazione nella conferma cambio email (`confirm-change`)**:
   - **Ambito**: Quando l'utente apre il link di verifica dal client email, potrebbe trovarsi su un dispositivo o browser diverso da quello in cui ha effettuato la richiesta (es. apre da smartphone un link generato su desktop).
   - **Punto di decisione**: L'endpoint `POST /api/user/email/confirm-change` deve richiedere il cookie di sessione autenticato o basarsi unicamente sul possesso del token crittografico SHA-256 monouso?
   - **Raccomandazione adottata**: Non richiedere la sessione autenticata per la conferma via token (esattamente come la verifica in registrazione US-01), per non creare barriere e fallimenti cross-device. Il JWT non contiene l'email (claim: `sub`, `role`, `status`, `tokenVersion`, `scope`): la sessione esistente resta valida e `/api/auth/me` e `/api/user/profile` leggono la nuova email dal database, quindi non occorre riemettere il cookie.

3. **Collisione email concorrente post-emissione token**:
   - **Ambito**: Tra il momento in cui l'utente riceve il link e il momento del clic (finestra fino a 24 ore), un nuovo utente potrebbe registrarsi con quell'indirizzo o un altro utente potrebbe richiederlo.
   - **Punto di decisione**: Garantire a livello di transazione SQL che `confirm-change` verifichi `NOT EXISTS (SELECT 1 FROM users WHERE LOWER(email) = LOWER(req.new_email) AND id != req.user_id)`. Se esiste già, fallire con `409 Conflict` e annullare la richiesta.

4. **Conferma step-up per eliminazione account Google SSO**:
   - **Ambito**: Gli utenti Google non hanno una password locale da verificare in `DELETE /api/user/account`.
   - **Punto di decisione**: È sufficiente una conferma testuale esplicita (`confirmationText: "ELIMINA"`) nel payload JSON o è richiesta una re-autenticazione forzata OAuth tramite prompt Google (`prompt=select_account`)?
   - **Raccomandazione adottata**: Per il livello di complessità attuale, è sufficiente la conferma testuale esplicita (`confirmationText: "ELIMINA"`), verificando comunque che la sessione JWT sia attiva e non compromessa.

5. **Interdizione della cancellazione per gli Operatori Comunali**:
   - **Ambito**: Gli operatori comunali gestiscono dati e log di moderazione sensibili.
   - **Decisione**: La specifica blocca tassativamente l'auto-cancellazione self-service per gli operatori (`403 Forbidden`), delegando la disattivazione del personale agli amministratori di sistema tramite CLI (`status = 'suspended'`).
