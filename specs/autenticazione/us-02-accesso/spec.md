# Specifica Tecnica: US-02 — Autenticazione e login con ruoli

## 1. Informazioni Generali

- **Epica**: `autenticazione` (`specs/autenticazione/intent.md`)
- **User Story**: `US-02` (`RF2`, `UC2`, D1 V1.2, Backlog Sprint 1)
- **Titolo**: Autenticazione e login con ruoli
- **Attori Coinvolti**:
  - `Utente registrato (Cittadino)`: accede alle funzionalità riservate (segnalazioni, Tandem, NoGoZone, profilo)
  - `Operatore comunale`: accede alle funzioni amministrative (moderazione segnalazioni, analisi territoriali); deve aggiornare la password al primo accesso
  - `Google Identity Services`: Identity Provider esterno (OAuth 2.0 Authorization Code Flow)
  - `Utente non registrato / Anonimo`: fruitore di servizi pubblici (consultazione mappa, pianificazione percorsi) o richiedente autenticazione
- **Obiettivo**: Consentire agli utenti registrati (cittadini e operatori comunali) di autenticarsi in modo sicuro tramite credenziali locali (email/password) o tramite account Google federato, gestendo l'emissione e la verifica di sessioni sicure tramite cookie HTTP-only contenenti JWT, differenziando i privilegi in base al ruolo (`citizen` vs `operator`), intercettando il primo accesso degli operatori per il cambio password obbligatorio e garantendo la chiusura sicura della sessione (logout).

---

## 2. Criteri di Accettazione Dettagliati (AC-US02)

- **`AC-US02-01` (Login con credenziali locali valide)**: Un cittadino o un operatore con credenziali corrette (email e password) e stato `active` riceve un codice di risposta `200 OK`. Il server imposta un cookie di sessione protetto HTTP-only (`auth_token`) contenente un JWT firmato con claims minimi (`sub` — identificativo utente —, `role`, `status`, `tokenVersion`, `scope`; vedi §4.2).
- **`AC-US02-02` (Blocco account non verificati)**: Se le credenziali corrispondono a un account in stato `pending_verification`, il sistema nega l'autenticazione con stato `403 Forbidden` e codice errore `ACCOUNT_NOT_VERIFIED`, fornendo indicazione all'utente di completare la verifica dell'indirizzo email prima di accedere.
- **`AC-US02-03` (Gestione credenziali non valide e anti-enumerazione)**: In caso di email non presente a sistema o password errata, il sistema risponde uniformemente con `401 Unauthorized` e codice errore generico `INVALID_CREDENTIALS`, impiegando un tempo di elaborazione costante (mitigazione timing attacks) e senza rivelare se l'indirizzo email sia registrato o meno.
- **`AC-US02-04` (Primo accesso Operatore e cambio password obbligatorio)**: Un operatore comunale provisionato amministrativamente con flag `must_change_password = true` riceve al login una risposta `200 OK` con payload indicante `mustChangePassword: true` e un token di sessione provvisorio a raggio limitato (`scope: "password_change"`). Al client è precluso l'accesso a qualsiasi risorsa protetta fintanto che la password non viene aggiornata.
- **`AC-US02-05` (Aggiornamento password temporanea operatore)**: L'endpoint dedicato al cambio password accetta la nuova password, verifica che soddisfi i requisiti di sicurezza (minimo 8 caratteri, almeno una maiuscola, una minuscola, un numero e un carattere speciale, come da policy di US-01) e che sia diversa da quella temporanea. All'esito positivo, aggiorna `password_hash`, imposta `must_change_password = false`, incrementa `token_version` ed emette il cookie di sessione definitivo con ruolo `operator`.
- **`AC-US02-06` (Accesso federato tramite Google SSO)**: Un cittadino già registrato tramite Google o con account locale precedentemente associato può autenticarsi completando il flusso OAuth 2.0 Code Flow. La callback imposta il cookie di sessione HTTP-only `auth_token` e reindirizza alla schermata applicativa principale. Se l'email appartiene a un account con ruolo `operator`, l'accesso Google è rifiutato (`operator_sso_not_allowed`) e non viene emessa alcuna sessione (Scenario 7).
- **`AC-US02-07` (Verifica sessione e controllo accessi basato su ruoli)**: L'endpoint di introspezione sessione `GET /api/auth/me` e i middleware di autorizzazione estraggono e validano il JWT dal cookie:
  - Se il token è assente, scaduto o non valido: risponde `401 Unauthorized`.
  - Se il ruolo dell'utente non soddisfa i privilegi richiesti dalla route (es. cittadino che tenta di accedere a endpoint operatore): risponde `403 Forbidden` (`FORBIDDEN_INSUFFICIENT_PERMISSIONS`).
  - Se `must_change_password` è attivo e l'utente invoca route diverse da cambio password: risponde `403 Forbidden` (`PASSWORD_CHANGE_REQUIRED`).
- **`AC-US02-08` (Logout e invalidazione sessione)**: L'invocazione dell'endpoint di logout invalida la sessione lato client eliminando il cookie `auth_token` (impostando `Max-Age=0` ed `Expires` nel passato) e incrementa la versione del token a database (`token_version`) per revocare immediatamente qualsiasi copia del JWT ancora in circolazione.
- **`AC-US02-09` (Protezione da attacchi brute-force: rate limiting sul login)**: Dopo 5 tentativi di login falliti dallo stesso IP/email in 15 minuti, il tentativo successivo riceve `429 Too Many Requests` con codice `RATE_LIMIT_EXCEEDED` e il tempo di attesa residuo, senza interrogare il database. La protezione è affidata al rate limiting (con ritardo crescente), senza blocco permanente dell'account a database (`RNF13`).

---

## 3. Endpoint Coinvolti

### 3.1. `POST /api/auth/login`
Autentica un utente tramite email e password locali.

- **Metodo**: `POST`
- **Path**: `/api/auth/login`
- **Autenticazione Richiesta**: Nessuna (Pubblico).
- **Rate Limiting**: Max 5 tentativi consecutivi falliti per IP / email ogni 15 minuti (`429 Too Many Requests`).
- **Request Headers**:
  - `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "email": "mario.rossi@example.com",
    "password": "Password123!"
  }
  ```
- **Risposte HTTP**:
  - **`200 OK` (Login eseguito con successo — Utente Attivo)**:
    - Imposta header `Set-Cookie: auth_token=<JWT>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400`
    ```json
    {
      "success": true,
      "message": "Autenticazione completata con successo.",
      "data": {
        "user": {
          "id": "d290f1ee-6c54-4b01-90e6-d701748f0851",
          "nickname": "mario_rossi",
          "email": "mario.rossi@example.com",
          "role": "citizen"
        },
        "mustChangePassword": false
      }
    }
    ```
  - **`200 OK` (Operatore al primo accesso — Cambio Password Richiesto)**:
    - Imposta header `Set-Cookie: auth_token=<JWT_SCOPED>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=1800` (token provvisorio con `scope: "password_change"`, durata 30 minuti)
    ```json
    {
      "success": true,
      "message": "Primo accesso rilevato. È necessario aggiornare la password temporanea.",
      "data": {
        "user": {
          "id": "e4a2c3bb-9123-4871-bc01-112233445566",
          "nickname": "operatore_trento",
          "email": "operatore@comune.trento.it",
          "role": "operator"
        },
        "mustChangePassword": true
      }
    }
    ```
  - **`400 Bad Request`**: Campi mancanti o formato email non valido.
    ```json
    {
      "success": false,
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "Dati di accesso non validi.",
        "details": [
          { "field": "email", "message": "Inserire un indirizzo email valido." },
          { "field": "password", "message": "La password è obbligatoria." }
        ]
      }
    }
    ```
  - **`401 Unauthorized`**: Credenziali non valide (email non registrata o password errata). Messaggio identico e tempo costante per prevenire enumerazione.
    ```json
    {
      "success": false,
      "error": {
        "code": "INVALID_CREDENTIALS",
        "message": "Email o password non corretti."
      }
    }
    ```
  - **`403 Forbidden`**: Account presente e credenziali corrette, ma indirizzo email non ancora verificato (`status = 'pending_verification'`) o account sospeso (`status = 'suspended'`).
    ```json
    {
      "success": false,
      "error": {
        "code": "ACCOUNT_NOT_VERIFIED",
        "message": "L'account non è ancora stato verificato. Controlla la tua email per attivarlo."
      }
    }
    ```
  - **`429 Too Many Requests`**: Superata la soglia di tentativi falliti consentiti.
    ```json
    {
      "success": false,
      "error": {
        "code": "RATE_LIMIT_EXCEEDED",
        "message": "Troppi tentativi di accesso falliti. Riprova tra 15 minuti."
      }
    }
    ```

---

### 3.2. `POST /api/auth/change-password`
Consente l'aggiornamento della password temporanea al primo accesso per gli operatori comunali (oppure l'aggiornamento ordinario per utenti autenticati).

- **Metodo**: `POST`
- **Path**: `/api/auth/change-password`
- **Autenticazione Richiesta**: Richiesta (Cookie `auth_token` contenente token con scope ordinario o scope provvisorio `password_change`).
- **Request Headers**:
  - `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "currentPassword": "TempPassword123!",
    "newPassword": "NuovaPasswordSicura2026!"
  }
  ```
- **Risposte HTTP**:
  - **`200 OK`**: Password aggiornata con successo. Viene rimosso il vincolo `must_change_password` ed emesso un nuovo cookie di sessione definitivo con pieni privilegi di ruolo.
    - `Set-Cookie: auth_token=<JWT_DEFINITIVO>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400`
    ```json
    {
      "success": true,
      "message": "Password aggiornata con successo. Ora puoi accedere a tutte le funzioni riservate."
    }
    ```
  - **`400 Bad Request`**: Nuova password non conforme ai criteri di robustezza, oppure nuova password coincidente con quella attuale.
    ```json
    {
      "success": false,
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "La nuova password non rispetta i requisiti di sicurezza o coincide con quella attuale.",
        "details": [
          { "field": "newPassword", "message": "La password deve contenere almeno 8 caratteri, una maiuscola, una minuscola, un numero e un simbolo speciale." }
        ]
      }
    }
    ```
  - **`401 Unauthorized`**: Utente non autenticato, sessione provvisoria scaduta o password attuale errata.
    ```json
    {
      "success": false,
      "error": {
        "code": "INVALID_CREDENTIALS",
        "message": "La password attuale specificata non è corretta."
      }
    }
    ```

---

### 3.3. `GET /api/auth/me`
Restituisce il profilo dell'utente autenticato e i dettagli della sessione in corso.

- **Metodo**: `GET`
- **Path**: `/api/auth/me`
- **Autenticazione Richiesta**: Richiesta (Cookie `auth_token`).
- **Risposte HTTP**:
  - **`200 OK`**: Dettagli dell'utente e ruolo ricavati dalla sessione validata contro il database.
    ```json
    {
      "success": true,
      "data": {
        "user": {
          "id": "d290f1ee-6c54-4b01-90e6-d701748f0851",
          "nickname": "mario_rossi",
          "email": "mario.rossi@example.com",
          "role": "citizen",
          "status": "active",
          "authProvider": "local"
        }
      }
    }
    ```
  - **`401 Unauthorized`**: Cookie di autenticazione assente, token malformato, firmato con chiave errata, scaduto o versione revocata (`token_version`).
    ```json
    {
      "success": false,
      "error": {
        "code": "UNAUTHORIZED",
        "message": "Sessione non valida o scaduta. Effettua nuovamente il login."
      }
    }
    ```
  - **`403 Forbidden`**: Utente in stato `must_change_password = true` che tenta di invocare endpoint ordinari prima dell'aggiornamento password.
    ```json
    {
      "success": false,
      "error": {
        "code": "PASSWORD_CHANGE_REQUIRED",
        "message": "È richiesto il cambio password obbligatorio prima di proseguire."
      }
    }
    ```

---

### 3.4. `POST /api/auth/logout`
Termina la sessione autenticata dell'utente corrente.

- **Metodo**: `POST`
- **Path**: `/api/auth/logout`
- **Autenticazione Richiesta**: Opzionale / Non bloccante (se il token è presente viene invalidato a DB incrementando `token_version`; in ogni caso il cookie viene cancellato dal browser).
- **Risposte HTTP**:
  - **`200 OK`**: Cookie rimosso e sessione chiusa.
    - `Set-Cookie: auth_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Strict; Secure`
    ```json
    {
      "success": true,
      "message": "Disconnessione effettuata con successo."
    }
    ```

---

### 3.5. `GET /api/auth/google` e `GET /api/auth/google/callback` (Login Google SSO)
Gli endpoint definiti in US-01 (`/api/auth/google` e `/api/auth/google/callback`) gestiscono congiuntamente registrazione e login per utenti con account Google.

- **Metodo**: `GET`
- **Path**: `/api/auth/google/callback`
- **Comportamento in US-02 (Utente Già Esistente)**:
  - Ricevuto l'authorization code da Google, il backend verifica il profilo Google.
  - Se l'utente esiste già con `google_id` associato:
    - Verifica che l'account sia in stato `active` (e non `suspended`).
    - Incrementa o valida `token_version`.
    - Genera il JWT con `role: citizen`.
    - Imposta il cookie `auth_token` ed effettua il redirect `302 Found` alla landing page (`/app/map` o dashboard cittadino).
  - Se l'utente esiste con stessa email ma `auth_provider = 'local'` (registrato in US-01 con password):
    - Se attivo, unifica l'identità associando `google_id` e concede il login.
    - Se l'account appartiene a un `operator`: vedasi discussione e blocco nelle *Aree di Concern*.

---

## 4. Modifiche al Modello Dati (PostgreSQL 16+)

La tabella `users` introdotta in `US-01` fornisce la struttura di base. Per supportare in modo robusto i requisiti di `US-02` (revoca token stateless, contatore dei tentativi falliti e audit di accesso; la protezione brute-force è affidata al rate limiting, senza lockout dell'account), sono introdotte le seguenti estensioni e vincoli al modello dati.

### 4.1. DDL Migrazione per US-02 (`002_add_auth_login_fields.sql`)

```sql
-- Estensione tabella users per supporto tracciamento accessi e revoca token JWT
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 1,
    ADD COLUMN IF NOT EXISTS failed_login_attempts INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP WITH TIME ZONE NULL,
    ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMP WITH TIME ZONE NULL;

-- Indice per ottimizzare la ricerca per email in fase di login
CREATE INDEX IF NOT EXISTS idx_users_login_lookup ON users (LOWER(email), status);

-- Tabella facoltativa di Audit Log per accessi e tentativi falliti (RNF13)
CREATE TABLE IF NOT EXISTS auth_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    email VARCHAR(255) NOT NULL,
    event_type VARCHAR(50) NOT NULL, -- 'LOGIN_SUCCESS', 'LOGIN_FAILED', 'LOGOUT', 'PASSWORD_CHANGED'
    ip_address VARCHAR(45) NOT NULL,
    user_agent TEXT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_auth_audit_logs_lookup ON auth_audit_logs (email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_auth_audit_logs_ip ON auth_audit_logs (ip_address, created_at DESC);
```

### 4.2. Struttura del Payload del Token JWT

Il token emesso dal backend Faro è firmato con algoritmo `HS256` utilizzando il segreto di ambiente `JWT_SECRET`. La scadenza standard è di 24 ore (`86400s`), mentre per il token temporaneo di primo accesso operatore è di 30 minuti (`1800s`).

```json
{
  "sub": "d290f1ee-6c54-4b01-90e6-d701748f0851",
  "role": "citizen",
  "status": "active",
  "tokenVersion": 1,
  "scope": "full_access",
  "iat": 1733385600,
  "exp": 1733472000
}
```

- Nel caso di operatore con `must_change_password = true`:
  - `"role": "operator"`
  - `"scope": "password_change"`
  - Questo impedisce l'uso del token per qualsiasi chiamata API diversa da `POST /api/auth/change-password`.

---

## 5. Scenari di Test Given-When-Then (BDD / Gherkin)

Ciascuno scenario è collegato ai criteri di accettazione specifici di `US-02` (`AC-US02-xx`) e, laddove applicabile, traccia la coerenza con i prerequisiti generati dalla registrazione `US-01` (`AC-US01-xx`).

### Scenario 1: Login con successo di un cittadino attivo
- **Riferimento AC**: `AC-US02-01` (Collegato a: `AC-US01-01`, `AC-US01-04`)
- **Given** un utente cittadino registrato tramite US-01 con email `"laura.bianchi@example.com"`, password `"Sicura1234#Password"` e stato `status = 'active'`
- **When** invia una richiesta `POST /api/auth/login` con:
  ```json
  {
    "email": "laura.bianchi@example.com",
    "password": "Sicura1234#Password"
  }
  ```
- **Then** il sistema risponde con status code `200 OK`
- **And** il corpo della risposta contiene `success: true`, `mustChangePassword: false` e i dati essenziali dell'utente (`id`, `nickname`, `email`, `role = 'citizen'`)
- **And** nell'header della risposta è presente `Set-Cookie` contenente `auth_token` con attributi `HttpOnly`, `SameSite=Strict` e `Path=/`
- **And** a database viene aggiornato il campo `last_login_at` dell'utente e azzerato `failed_login_attempts`.

---

### Scenario 2: Blocco del login per account non ancora verificato
- **Riferimento AC**: `AC-US02-02` (Collegato a: `AC-US01-01`, `AC-US01-04`)
- **Given** un utente che ha completato la registrazione in US-01 ma non ha ancora verificato l'email (`status = 'pending_verification'`) con email `"marco.verdi@example.com"` e password corretta
- **When** invia una richiesta `POST /api/auth/login` con email e password corrette
- **Then** il sistema risponde con status code `403 Forbidden`
- **And** il corpo della risposta contiene codice errore `ACCOUNT_NOT_VERIFIED` e messaggio che invita a verificare l'indirizzo email
- **And** non viene impostato alcun cookie di sessione `auth_token`.

---

### Scenario 3: Tentativo di login con credenziali errate o utente inesistente (Anti-Enumeration)
- **Riferimento AC**: `AC-US02-03` (Collegato a: `AC-US01-02`, `AC-US01-03`, `RNF12`, `RNF13`)
- **Given** un utente con email non presente a sistema `"non.esisto@example.com"` oppure un utente registrato con password errata
- **When** invia una richiesta `POST /api/auth/login`
- **Then** il sistema impiega un tempo di calcolo allineato al costo di hashing (mitigazione side-channel timing attack)
- **And** risponde con status code `401 Unauthorized`
- **And** il corpo della risposta contiene codice errore `INVALID_CREDENTIALS` con messaggio generico `"Email o password non corretti."` sia per email inesistente sia per password errata
- **And** se l'email esiste, il contatore `failed_login_attempts` viene incrementato di 1.

---

### Scenario 4: Primo accesso Operatore Comunale con password temporanea
- **Riferimento AC**: `AC-US02-04` (Collegato a: `AC-US01-01`, `AC-EPIC-AUTH-05`)
- **Given** un utente operatore comunale provisionato da CLI con email `"operatore@comune.trento.it"`, password temporanea `"TempP@ss2026!"`, `role = 'operator'` e `must_change_password = true`
- **When** invia una richiesta `POST /api/auth/login` con le credenziali fornite
- **Then** il sistema risponde con status code `200 OK`
- **And** il payload della risposta contiene `mustChangePassword: true` e `role: "operator"`
- **And** il cookie `auth_token` emesso contiene un JWT con payload `"scope": "password_change"` e scadenza ridotta a 30 minuti
- **And** qualsiasi successiva richiesta a endpoint applicativi protetti (es. moderazione segnalazioni o `GET /api/auth/me`) restituisce `403 Forbidden` con codice `PASSWORD_CHANGE_REQUIRED`.

---

### Scenario 5: Aggiornamento obbligatorio della password per l'operatore
- **Riferimento AC**: `AC-US02-05` (Collegato a: `AC-US01-02`, `AC-EPIC-AUTH-05`)
- **Given** un operatore comunale autenticato con token provvisorio `scope: "password_change"` e `must_change_password = true`
- **When** invia una richiesta `POST /api/auth/change-password` con:
  ```json
  {
    "currentPassword": "TempP@ss2026!",
    "newPassword": "DefinitivaSicura123#Comune"
  }
  ```
- **Then** il sistema verifica la robustezza della nuova password e la validità della password attuale
- **And** aggiorna nel database:
  - `password_hash` con il nuovo hash cifrato
  - `must_change_password = false`
  - `password_changed_at = CURRENT_TIMESTAMP`
  - `token_version = token_version + 1`
- **And** risponde con status code `200 OK`
- **And** imposta un nuovo cookie `auth_token` contenente un JWT con `"scope": "full_access"`, conferendo pieni privilegi operatore.

---

### Scenario 6: Accesso cittadino esistente tramite Google SSO
- **Riferimento AC**: `AC-US02-06` (Collegato a: `AC-US01-06`, `AC-US01-07`)
- **Given** un utente cittadino con account Google già collegato nel database Faro (`google_id = "google-998877"`, `status = 'active'`)
- **When** completa con successo il flusso OAuth Google atterrando su `GET /api/auth/google/callback?code=VALID_CODE&state=VALID_STATE`
- **Then** il backend valida lo state CSRF e recupera il token da Google
- **And** riconosce l'utente tramite `google_id`
- **And** emette un JWT con `role: "citizen"` impostato nel cookie HTTP-only `auth_token`
- **And** risponde con `302 Found` reindirizzando il client alla home dell'applicazione (`/app/map`).

---

### Scenario 7: Blocco tentativo di login Google con account Operatore
- **Riferimento AC**: `AC-US02-06`, `AC-US02-07` (Collegato a: `AC-US01-06`, `RF2`)
- **Given** un utente registrato nel sistema con ruolo `operator` ed email `"operatore@comune.trento.it"`
- **When** tenta di accedere tramite Google SSO con la medesima email su `GET /api/auth/google/callback`
- **Then** il backend rileva che il profilo corrisponde a un account `operator`
- **And** rifiuta il login federato per motivi di conformità e sicurezza del ruolo amministrativo
- **And** reindirizza con status `302 Found` verso `/auth/login?error=operator_sso_not_allowed`
- **And** non emette alcun cookie di autenticazione operatore.

---

### Scenario 8: Introspezione della sessione utente attiva (`GET /api/auth/me`)
- **Riferimento AC**: `AC-US02-07` (Collegato a: `AC-US01-01`, `AC-US01-04`)
- **Given** un utente cittadino autenticato con cookie HTTP-only `auth_token` valido e `token_version` corrispondente a DB
- **When** il client invia una richiesta `GET /api/auth/me`
- **Then** il sistema valida la firma del JWT e l'integrità del token
- **And** risponde con status code `200 OK`
- **And** restituisce il profilo con `id`, `nickname`, `email`, `role: "citizen"`, `status: "active"`.

---

### Scenario 9: Controllo accessi basato sui ruoli (Isolamento Cittadino vs Operatore)
- **Riferimento AC**: `AC-US02-07` (Collegato a: `AC-US01-01`, `RF2`, `RNF13`)
- **Given** un utente autenticato con ruolo `citizen`
- **When** invia una richiesta a un endpoint riservato agli operatori comunali (es. `GET /api/operator/reports/contested` o analisi territoriale)
- **Then** il middleware di autorizzazione verifica il claim `role` del token
- **And** rifiuta l'accesso con status code `403 Forbidden`
- **And** il corpo della risposta contiene codice errore `FORBIDDEN_INSUFFICIENT_PERMISSIONS`.

---

### Scenario 10: Chiusura sessione e logout (Invalidazione token)
- **Riferimento AC**: `AC-US02-08` (Collegato a: `AC-US01-01`, `RNF13`)
- **Given** un utente autenticato con cookie `auth_token` attivo
- **When** invia una richiesta `POST /api/auth/logout`
- **Then** il sistema risponde con status code `200 OK`
- **And** invia l'header `Set-Cookie` per `auth_token` con valore vuoto e data di scadenza passata (`Max-Age=0`)
- **And** a database incrementa `token_version` dell'utente di 1
- **And** una successiva richiesta a `GET /api/auth/me` con il vecchio JWT viene respinta con `401 Unauthorized`.

---

### Scenario 11: Protezione da attacchi brute-force e rate limiting sul login
- **Riferimento AC**: `AC-US02-09`, `AC-US02-03` (Collegato a: `AC-US01-01`, `RNF13`)
- **Given** un client che esegue 5 tentativi consecutivi di login con credenziali errate dal medesimo IP entro 15 minuti
- **When** invia il 6° tentativo di login
- **Then** il middleware di rate limiting intercetta la richiesta prima della query al database
- **And** risponde immediatamente con status code `429 Too Many Requests`
- **And** il corpo della risposta contiene codice errore `RATE_LIMIT_EXCEEDED` con il tempo di attesa residuo.

---

## 6. Aree di Concern e Decisioni Aperte (Flag di Blocco / Chiarimento)

Prima di procedere con l'implementazione del codice e della suite di test per US-02, il team deve dirimere le seguenti ambiguità e potenziali conflitti normativi tra requisiti:

### 1. Conflitto RF2 vs Sicurezza del Ruolo Operatore (Google SSO per Operatori) — *decisione adottata: Opzione A*
- **Contesto**: Il requisito funzionale `RF2` afferma testualmente: *"cittadini e operatori si autenticano con email e password o account esterno (Google)"*. Al contrario, le specifiche di sicurezza D1 e `intent.md` prescrivono che gli operatori comunali vengano censiti esclusivamente tramite script di provisioning CLI (`npm run db:provision:operator`) con password temporanea e cambio obbligatorio (`AC-EPIC-AUTH-05`).
- **Problema**: Se un operatore comunale potesse accedere liberamente tramite Google SSO con la propria email `@comune.trento.it`, si aggirerebbe il controllo della password temporanea e non vi sarebbe garanzia di gestione delle credenziali istituzionali secondo gli standard di sicurezza del Comune. Inoltre, Google OAuth standard non garantisce domini vincolati a meno di non integrare Google Workspace for Education/Government con restrizione di dominio.
- **Decisione richiesta**:
  - *Opzione A (Consigliata per sicurezza)*: Riservare Google SSO **esclusivamente al ruolo `citizen`**. Se un account con ruolo `operator` tenta l'accesso Google, bloccare la richiesta con errore dedicato (`operator_sso_not_allowed`) e imporre credenziali locali con cambio password.
  - *Opzione B (Integrazione federata estesa)*: Consentire Google SSO per gli operatori solo se l'email coincide con un operatore già provisionato e appartiene al dominio whitelist `@comune.trento.it`, saltando il cambio password temporanea in quanto delegato alla sicurezza di Google Workspace.

---

### 2. Meccanismo di Gestione della Sessione durante `must_change_password`
- **Contesto**: Quando un operatore esegue il primo login, deve essere forzato a cambiare password senza poter navigare nell'applicazione.
- **Problema**: Come preservare l'autenticazione durante il passaggio alla form di cambio password senza concedere accesso alle API protette?
- **Decisione adottata nella specifica**: Emissione di un JWT con claim ristretto `"scope": "password_change"` e scadenza breve (30 minuti). Il middleware globale di autenticazione intercetta qualsiasi richiesta con tale scope e, se la route invocata non è `POST /api/auth/change-password`, restituisce `403 Forbidden` (`PASSWORD_CHANGE_REQUIRED`). Confermare se questa architettura soddisfa le esigenze del frontend.

---

### 3. Strategia di Invalidazione dei JWT al Logout (Stateless vs Stateful)
- **Contesto**: I cookie HTTP-only eliminati dal client (`Set-Cookie: auth_token=; Max-Age=0`) terminano la sessione nel browser, ma il JWT rimane crittograficamente valido fino al timestamp `exp` (24 ore).
- **Problema**: Se un token viene sottratto prima del logout o se un utente cambia password da un altro dispositivo, il token precedente continuerebbe a essere accettato da un'architettura puramente stateless.
- **Decisione proposta**: Introduzione della colonna `token_version INT` sulla tabella `users`. Il payload JWT include `"tokenVersion": <int>`. A ogni logout o cambio password, il backend incrementa `token_version` nel database. Il middleware di autenticazione verifica che il `tokenVersion` nel JWT coincida con il valore attuale a DB.
  - *Trade-off*: Richiede una lettura a DB per richiesta autenticata (o cache in memory). Poiché lo stack prevede PostgreSQL locale/Neon e le sessioni attive sono contenute (target di carico da RNF2: max 300 utenti concorrenti), il costo è trascurabile a fronte di una sicurezza di revoca immediata. Confermare approvazione.

---

### 4. Rate Limiting su IP vs Blocco Utente (Account Lockout) per Prevenire DoS — *decisione adottata: solo rate limiting, nessun lockout a database*
- **Contesto**: La protezione brute-force richiesta da RNF13 può essere applicata a livello di indirizzo IP sorgente oppure bloccando l'account per N tentativi falliti consecutivi (`failed_login_attempts >= 5`).
- **Problema**: Il blocco dell'account a database apre a potenziali attacchi di tipo *Denial of Service (DoS)* verso utenti legittimi (un attaccante potrebbe bloccare deliberatamente l'account di un cittadino o di un operatore inserendo 5 password errate).
- **Decisione proposta**: Applicare il rate limiting primario tramite middleware Express (`express-rate-limit`) aggregando per combinazione di `IP` e `email` (max 5 fallimenti in 15 minuti), restituendo `429 Too Many Requests` senza bloccare definitivamente l'account a database per IP differenti, garantendo al contempo mitigazione distribuita con incremento esponenziale del ritardo di risposta (exponential backoff).

---

### 5. Dati del Profilo restituiti al Login e Minimizzazione GDPR (RNF5)
- **Contesto**: Al completamento del login, il payload JSON restituisce un sottoinsieme di dati utente per popolare lo stato del frontend (`user: { id, nickname, email, role }`).
- **Problema**: Evitare l'esposizione accidentale di campi sensibili (`password_hash`, `token_version`, `google_id`, audit logs).
- **Decisione vincolante**: Definire una funzione di serializzazione rigorosa (es. `userDto.toSafeObject(user)`) che esclude esplicitamente tutti i campi interni prima di inviare la risposta al client.
