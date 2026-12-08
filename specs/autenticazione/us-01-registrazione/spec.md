# Specifica Tecnica: US-01 — Registrazione utente tramite email/password o Google

## 1. Informazioni Generali

- **Epica**: `autenticazione` (`specs/autenticazione/intent.md`)
- **User Story**: `US-01` (`RF3`, `UC1`, D1 V1.2, Backlog Sprint 1)
- **Titolo**: Registrazione utente tramite email/password o Google
- **Attori Coinvolti**:
  - `Utente non registrato` (richiedente)
  - `Cittadino registrato` (ruolo assegnato al completamento)
  - `Google Identity Services` (Identity Provider esterno)
- **Obiettivo**: Consentire a un nuovo cittadino di creare un account sulla piattaforma Faro in modo sicuro, verificando l'indirizzo email oppure utilizzando l'autenticazione federata Google SSO tramite OAuth 2.0 Authorization Code Flow.

---

## 2. Criteri di Accettazione Dettagliati (AC-US01)

- **`AC-US01-01` (Registrazione con credenziali valide)**: L'utente invia `nickname`, `email` e `password`. Se i dati sono conformi e non duplicati, il sistema crea il profilo in stato `pending_verification`, genera un token crittografico temporaneo con validità di 24 ore e invia un'email con il link di verifica.
- **`AC-US01-02` (Validazione formati e robustezza credenziali)**: Il sistema rigetta la richiesta con `400 Bad Request` se:
  - Il formato dell'email non è valido (standard RFC 5322);
  - Il `nickname` ha lunghezza inferiore a 3 o superiore a 30 caratteri, oppure contiene caratteri speciali non ammessi (consentiti: caratteri alfanumerici, trattino, underscore);
  - La `password` non soddisfa la policy di sicurezza (minimo 8 caratteri, almeno una lettera maiuscola, una minuscola, un numero e un carattere speciale tra `!@#$%^&*()_+-=[]{}|;:,.<>?`).
- **`AC-US01-03` (Controllo duplicati email e nickname)**: Il sistema impedisce la creazione di account con `email` o `nickname` già registrati nel database, restituendo `409 Conflict` con codice `RESOURCE_ALREADY_EXISTS` (Opzione A della sezione 6, punto 2; il reinoltro del link di verifica resta invece sempre generico).
- **`AC-US01-04` (Conferma dell'indirizzo email tramite link temporaneo)**: L'apertura del link di verifica contenente un token valido e non scaduto aggiorna lo stato dell'account da `pending_verification` ad `active`, invalida il token utilizzato e consente il login.
- **`AC-US01-05` (Gestione token non valido o scaduto e reinoltro)**: Se il token di verifica è inesistente, manomesso, già consumato o scaduto (> 24 ore), il sistema rifiuta la conferma e fornisce indicazioni per richiedere un nuovo link di verifica tramite l'endpoint dedicato.
- **`AC-US01-06` (Registrazione rapida tramite Google SSO)**: Tramite OAuth 2.0 Authorization Code Flow, l'utente autenticato su Google viene censito con stato `active` (email verificata da Google), ruolo `citizen`, provider `google` e `google_id` univoco. Viene generato un nickname di default se non inserito.
- **`AC-US01-07` (Riconciliazione account Google vs locale)**: Se un utente tenta la registrazione con Google e l'email esiste già registrata localmente con password:
  - Se l'account locale è già `active`, l'accesso Google viene collegato (`account linking`) associando il `google_id` al profilo esistente: la verifica di sicurezza è l'email verificata da Google (`email_verified = true`), senza ulteriore richiesta di password; `auth_provider` resta `'local'` (vincolo `chk_users_credentials`);
  - Se l'account locale è in `pending_verification`, la verifica di Google attesta la proprietà dell'indirizzo email: l'account viene promosso ad `active` collegando il `google_id` e scartando le credenziali impostate in registrazione, che non erano mai state verificate (`password_hash = NULL`, `auth_provider = 'google'`, token di verifica pendenti invalidati). Così chi ha registrato un'email altrui senza possederla non conserva una password valida (anti pre-hijacking, vedi §6 punto 5).
  - Se l'account esistente ha ruolo `operator`, il collegamento è rifiutato: il Google SSO è riservato ai cittadini (`operator_sso_not_allowed`, vedi US-02).

---

## 3. Endpoint Coinvolti

### 3.1. `POST /api/auth/register`
Avvia la registrazione classica tramite email e password.

- **Autenticazione**: Nessuna (Pubblico / Anonimo).
- **Rate Limiting**: Max 5 richieste per IP in un intervallo di 15 minuti.
- **Request Headers**:
  - `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "nickname": "mario_rossi",
    "email": "mario.rossi@example.com",
    "password": "Password123!"
  }
  ```
- **Risposte HTTP**:
  - **`201 Created`**: Registrazione avviata. Account creato in stato `pending_verification` e email di verifica inviata.
    ```json
    {
      "success": true,
      "message": "Registrazione completata con successo. Controlla la tua casella email per verificare l'account.",
      "data": {
        "id": "d290f1ee-6c54-4b01-90e6-d701748f0851",
        "email": "mario.rossi@example.com",
        "status": "pending_verification"
      }
    }
    ```
  - **`400 Bad Request`**: Dati mancanti o non conformi ai requisiti di validazione.
    ```json
    {
      "success": false,
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "Dati di registrazione non validi",
        "details": [
          { "field": "password", "message": "La password deve contenere almeno 8 caratteri, una maiuscola, una minuscola, un numero e un simbolo speciale." }
        ]
      }
    }
    ```
  - **`409 Conflict`**: Email o nickname già esistente a sistema.
    ```json
    {
      "success": false,
      "error": {
        "code": "RESOURCE_ALREADY_EXISTS",
        "message": "L'indirizzo email o il nickname specificato è già registrato."
      }
    }
    ```
  - **`429 Too Many Requests`**: Superata la soglia di tentativi di registrazione consentiti.
    ```json
    {
      "success": false,
      "error": {
        "code": "RATE_LIMIT_EXCEEDED",
        "message": "Troppi tentativi di registrazione. Riprova tra 15 minuti."
      }
    }
    ```

---

### 3.2. `POST /api/auth/verify-email`
Verifica il token ricevuto via email e attiva l'account dell'utente.
*(Nota: il link nell'email atterra su una route frontend `/auth/verify?token=XYZ`, la quale invoca questa API POST).*

- **Autenticazione**: Nessuna (Pubblico).
- **Request Headers**:
  - `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "token": "a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0"
  }
  ```
- **Risposte HTTP**:
  - **`200 OK`**: Account attivato con successo.
    ```json
    {
      "success": true,
      "message": "Indirizzo email verificato con successo. Ora puoi effettuare l'accesso.",
      "data": {
        "id": "d290f1ee-6c54-4b01-90e6-d701748f0851",
        "status": "active"
      }
    }
    ```
  - **`400 Bad Request`**: Token assente, malformato o già utilizzato.
    ```json
    {
      "success": false,
      "error": {
        "code": "INVALID_TOKEN",
        "message": "Il token di verifica non è valido o è già stato utilizzato."
      }
    }
    ```
  - **`410 Gone`**: Token scaduto (oltre 24 ore dalla generazione).
    ```json
    {
      "success": false,
      "error": {
        "code": "TOKEN_EXPIRED",
        "message": "Il link di verifica è scaduto. Richiedi un nuovo link di conferma."
      }
    }
    ```

---

### 3.3. `POST /api/auth/resend-verification`
Richiede un nuovo link di verifica per un account non ancora attivato.

- **Autenticazione**: Nessuna (Pubblico).
- **Rate Limiting**: Max 3 richieste per email/IP in un intervallo di 15 minuti.
- **Request Body**:
  ```json
  {
    "email": "mario.rossi@example.com"
  }
  ```
- **Risposte HTTP**:
  - **`200 OK`**: Risposta standard (restituita sia se l'email esiste in stato pending, sia per protezione anti-enumerazione se non esiste o è già attiva).
    ```json
    {
      "success": true,
      "message": "Se l'indirizzo email è registrato e non ancora verificato, riceverai a breve un nuovo link di conferma."
    }
    ```
  - **`400 Bad Request`**: Formato email non valido.
  - **`429 Too Many Requests`**: Superata la frequenza massima di reinoltro.

---

### 3.4. `GET /api/auth/google`
Avvia il flusso OAuth 2.0 Authorization Code Flow reindirizzando l'utente al server di autorizzazione di Google.

- **Autenticazione**: Nessuna (Pubblico).
- **Parametri Query opzionali**: `redirect_uri` (validato su whitelist consentita).
- **Risposte HTTP**:
  - **`302 Found`**: Reindirizza a `https://accounts.google.com/o/oauth2/v2/auth` con:
    - `client_id`: ID client Google
    - `redirect_uri`: callback registrata sul backend (`https://<domain>/api/auth/google/callback`)
    - `response_type`: `code`
    - `scope`: `openid email profile`
    - `state`: token crittografico casuale salvato in cookie di sessione temporaneo per protezione CSRF.

---

### 3.5. `GET /api/auth/google/callback`
Riceve il codice di autorizzazione da Google, valida il parametro `state`, scambia il codice per i token di Google, ottiene i dati del profilo e gestisce login o registrazione rapida.

- **Autenticazione**: Nessuna (Validazione tramite `code` e `state`).
- **Parametri Query**:
  - `code`: codice temporaneo emesso da Google
  - `state`: valore per verifica CSRF corrispondente al cookie temporaneo emesso in `/api/auth/google`
  - `error`: eventuale codice di errore restituito da Google (es. `access_denied`)
- **Risposte HTTP**:
  - **`302 Found` (Successo)**:
    - Se l'utente non esiste, viene creato con `role='citizen'`, `status='active'`, `google_id` e nickname derivato;
    - Se esiste già, viene collegato o confermato;
    - Imposta il cookie di sessione HTTP-only `auth_token` con il JWT di Faro;
    - Reindirizza al frontend (es. `Location: /app/map` o landing page dell'applicazione).
  - **`302 Found` (Errore)**:
    - In caso di rifiuto consenso da parte dell'utente o stato CSRF non corrispondente, reindirizza al frontend con parametro di errore (es. `Location: /auth/login?error=oauth_failed`).
  - **`400 Bad Request` / `409 Conflict`**: Errore nello scambio codici o conflitto non sanabile sui dati.

---

## 4. Modifiche al Modello Dati (PostgreSQL 16+)

L'accesso ai dati segue il **Repository Pattern** tramite il driver `pg` nativo con query SQL esplicite e parametrizzate, senza ORM.

### 4.1. Definizione DDL Tabelle e Vincoli

```sql
-- Estensione per generazione UUID nativa
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Tabella Utenti
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nickname VARCHAR(30) NOT NULL,
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NULL, -- NULL per utenti registrati esclusivamente con Google SSO
    role VARCHAR(20) NOT NULL DEFAULT 'citizen',
    status VARCHAR(30) NOT NULL DEFAULT 'pending_verification',
    auth_provider VARCHAR(20) NOT NULL DEFAULT 'local', -- 'local' oppure 'google'
    google_id VARCHAR(255) NULL,
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    -- Vincoli di integrità
    CONSTRAINT chk_users_role CHECK (role IN ('citizen', 'operator')),
    CONSTRAINT chk_users_status CHECK (status IN ('pending_verification', 'active', 'suspended')),
    CONSTRAINT chk_users_auth_provider CHECK (auth_provider IN ('local', 'google')),
    CONSTRAINT chk_users_credentials CHECK (
        (auth_provider = 'local' AND password_hash IS NOT NULL) OR
        (auth_provider = 'google' AND google_id IS NOT NULL)
    )
);

-- Indici univoci e di ricerca (case-insensitive per email e nickname)
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower ON users (LOWER(email));
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_nickname_lower ON users (LOWER(nickname));
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_google_id ON users (google_id) WHERE google_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_users_status ON users (status);

-- Tabella Token di Verifica Email
CREATE TABLE IF NOT EXISTS email_verification_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL, -- Hash SHA-256 del token inviato via email
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    consumed_at TIMESTAMP WITH TIME ZONE NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_email_verification_token_hash UNIQUE (token_hash)
);

CREATE INDEX IF NOT EXISTS idx_email_verification_user ON email_verification_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_email_verification_lookup ON email_verification_tokens (token_hash, expires_at) WHERE consumed_at IS NULL;
```

---

## 5. Scenari di Test Given-When-Then (BDD / Gherkin)

### Scenario 1: Registrazione classica con dati validi
- **Riferimento AC**: `AC-US01-01`, `AC-US01-02`
- **Given** un utente non registrato con email `"laura.bianchi@example.com"` e nickname `"laurab"` non presenti a sistema
- **When** invia una richiesta `POST /api/auth/register` con payload:
  ```json
  {
    "nickname": "laurab",
    "email": "laura.bianchi@example.com",
    "password": "Sicura1234#Password"
  }
  ```
- **Then** il sistema risponde con status code `201 Created`
- **And** nel database viene creato un record `users` con `role = 'citizen'` e `status = 'pending_verification'`
- **And** la password memorizzata nel campo `password_hash` è cifrata con salt (bcrypt / Argon2id) e non corrisponde al testo in chiaro
- **And** viene creato un record in `email_verification_tokens` con scadenza a +24 ore
- **And** viene inviato un messaggio email all'indirizzo con il link contenente il token generato.

---

### Scenario 2: Registrazione fallita per password debole o formati non validi
- **Riferimento AC**: `AC-US01-02`
- **Given** un utente non registrato
- **When** invia una richiesta `POST /api/auth/register` con password debole `"12345"` oppure nickname non valido `"!invalid#name"`
- **Then** il sistema risponde con status code `400 Bad Request`
- **And** il corpo della risposta contiene il codice di errore `"VALIDATION_ERROR"` con l'elenco dei campi non conformi
- **And** nessun record viene inserito nel database e nessuna email viene inviata.

---

### Scenario 3: Registrazione fallita per email o nickname duplicato
- **Riferimento AC**: `AC-US01-03`
- **Given** un utente registrato con email `"mario.rossi@example.com"` e nickname `"mario_r"`
- **When** un nuovo utente tenta una richiesta `POST /api/auth/register` specificando `"mario.rossi@example.com"` o `"mario_r"`
- **Then** il sistema intercetta la violazione del vincolo di unicità
- **And** risponde con status code `409 Conflict` e messaggio informativo
- **And** non viene generato alcun nuovo token o utente duplicato.

---

### Scenario 4: Attivazione account con link e token di verifica valido
- **Riferimento AC**: `AC-US01-04`
- **Given** un utente con stato `pending_verification` e un token di verifica generato da meno di 24 ore non ancora consumato
- **When** il frontend invia la richiesta `POST /api/auth/verify-email` con il token estratto dal link
- **Then** il sistema risponde con status code `200 OK`
- **And** il record utente in `users` viene aggiornato con `status = 'active'`
- **And** il record del token in `email_verification_tokens` registra il timestamp `consumed_at`
- **And** l'utente può ora eseguire l'autenticazione con le proprie credenziali.

---

### Scenario 5: Tentativo di verifica con token scaduto
- **Riferimento AC**: `AC-US01-05`
- **Given** un utente con stato `pending_verification` e un token generato più di 24 ore fa (`expires_at < NOW()`)
- **When** viene inviata la richiesta `POST /api/auth/verify-email` con tale token
- **Then** il sistema risponde con status code `410 Gone` e codice errore `"TOKEN_EXPIRED"`
- **And** lo stato dell'utente rimane `pending_verification`
- **And** il token non viene consumato.

---

### Scenario 6: Reinoltro del link di verifica per account non attivo
- **Riferimento AC**: `AC-US01-05`
- **Given** un utente registrato in stato `pending_verification` con token precedente scaduto o smarrito
- **When** invia una richiesta `POST /api/auth/resend-verification` indicando la propria email
- **Then** il sistema invalida eventuali token precedenti non consumati per quell'utente
- **And** genera un nuovo token di verifica con validità 24 ore
- **And** invia una nuova email di conferma
- **And** risponde con status code `200 OK`.

---

### Scenario 7: Registrazione rapida nuovo cittadino tramite Google OAuth2
- **Riferimento AC**: `AC-US01-06`
- **Given** un utente con account Google valido (`email: "giulia.verdi@gmail.com"`, `sub: "google-10928374"`) non registrato su Faro
- **When** l'utente completa il flusso Google e il backend riceve la callback in `GET /api/auth/google/callback` con codice valido
- **Then** il backend recupera il profilo da Google
- **And** crea automaticamente un record in `users` con:
  - `email = 'giulia.verdi@gmail.com'`
  - `status = 'active'` (verifica garantita da Google)
  - `role = 'citizen'`
  - `auth_provider = 'google'`
  - `google_id = 'google-10928374'`
  - `password_hash = NULL`
- **And** genera un JWT con `role: citizen` e imposta il cookie HTTP-only `auth_token`
- **And** reindirizza l'utente alla schermata iniziale dell'applicazione con stato `302 Found`.

---

### Scenario 8: Accesso Google con email già registrata localmente (Account Linking)
- **Riferimento AC**: `AC-US01-07`, `AC-US01-03`
- **Given** un utente già registrato localmente con email `"giulia.verdi@gmail.com"` in stato `active` con password locale
- **When** l'utente esegue il login/registrazione tramite Google con la medesima email
- **Then** il backend rileva la presenza dell'indirizzo email
- **And** collega in modo sicuro l'identità associando `google_id` al profilo esistente (mantenendo `auth_provider = 'local'`, nel rispetto del vincolo `chk_users_credentials`)
- **And** imposta il cookie di sessione per l'utente, consentendogli l'accesso senza duplicare il record.

---

### Scenario 8b: Accesso Google con email registrata localmente ma non ancora verificata (anti pre-hijacking)
- **Riferimento AC**: `AC-US01-07`
- **Given** un account locale in stato `pending_verification` con email `"giulia.verdi@gmail.com"` e una password scelta da chi ha effettuato la registrazione
- **When** il titolare dell'email esegue il login/registrazione tramite Google con la medesima email (`email_verified = true`)
- **Then** il backend promuove l'account a `status = 'active'`, associa `google_id` e imposta `auth_provider = 'google'`
- **And** azzera `password_hash` e invalida i token di verifica pendenti, così la password originaria non consente più l'accesso
- **And** imposta il cookie di sessione per l'utente senza duplicare il record.

---

### Scenario 9: Protezione da abusi e Rate Limiting sulla registrazione
- **Riferimento AC**: `AC-US01-01`, `RNF13`
- **Given** un client che esegue 6 richieste consecutive a `POST /api/auth/register` in meno di 15 minuti dal medesimo IP
- **When** perviene la 6ª richiesta
- **Then** il middleware di rate limiting intercetta la chiamata
- **And** restituisce immediatamente `429 Too Many Requests` senza interrogare il database o inviare email.

---

## 6. Aree di Concern e Decisioni Aperte (Flag di Blocco / Chiarimento)

Prima di procedere all'implementazione del codice e dei test della US-01, devono essere esaminate e confermate dal team le seguenti aree di ambiguità:

1. **Collisione del Nickname nella registrazione automatica Google**:
   - *Problema*: Quando un utente accede per la prima volta con Google, Google restituisce il `name` (es. "Mario Rossi"), ma non un nickname univoco conforme ai vincoli del sistema (es. max 30 caratteri, caratteri alfanumerici, univoco). Se esiste già un utente con lo stesso nickname derivato, la query SQL violerà l'indice univoco `uq_users_nickname_lower`.
   - *Decisione richiesta*: Generare un nickname univoco automatico (es. `mario_rossi_a7b2` con suffisso casuale) permettendo poi la modifica nella US-03 (*Gestione profilo*), oppure richiedere uno step intermedio di completamento profilo (modal "Scegli il tuo nickname") prima di finalizzare l'account?

2. **Rischio Enumerazione Utenti via `409 Conflict` su Registrazione** (*decisione adottata: Opzione A*, coerente con Scenario 3, plan e OpenAPI):
   - *Problema*: Restituire `409 Conflict` con messaggio esplicito *"L'email è già in uso"* permette a un attaccante di sondare la presenza di utenti nella piattaforma (violazione del principio di privacy RNF5 / OWASP User Enumeration).
   - *Opzioni*:
     - **Opzione A (Standard API)**: Restituire `409 Conflict` con messaggio di email o nickname duplicato (usabilità immediata per il cittadino).
     - **Opzione B (Privacy-First / Anti-Enumeration)**: Restituire sempre `201 Created` con messaggio generico *"Se non sei ancora registrato, riceverai una email di conferma"*, e inviare all'indirizzo già registrato una notifica informativa: *"Qualcuno ha tentato di registrarsi con questa email; se eri tu, puoi reimpostare la password"*.

3. **Politica di Pulizia degli Account `pending_verification` non confermati**:
   - *Problema*: Se un utente inserisce un'email errata o non clicca mai sul link di verifica, l'indirizzo email e il nickname rimangono occupati a database all'infinito, impedendo registrazioni future legittime.
   - *Decisione richiesta*: Introdurre un job periodico (es. pg_cron o cron Node.js) che elimina gli utenti in stato `pending_verification` più vecchi di 48 ore, oppure consentire la sovrascrittura/re-registrazione se l'account esistente è ancora `pending_verification` ed è scaduto?

4. **Metodo HTTP per il link inviato via email (`GET` vs `POST`)**:
   - *Problema*: I client di posta e i browser aprono i link solo tramite metodo `GET`. Tuttavia, l'attivazione dell'account muta lo stato del database (non è un'operazione idempotente di sola lettura). Alcuni scanner anti-phishing/antivirus aprono automaticamente i link nelle email tramite `GET`, rischiando di consumare il token prematuramente.
   - *Decisione adottata*: Il link nell'email punta a un URL frontend (`https://<host>/auth/verify?token=...`). La pagina web carica ed esegue una chiamata esplicita `POST /api/auth/verify-email` con pulsante o dopo controllo client-side, proteggendo il token dai bot automatici di anteprima email. Confermare se questo flusso rispetta l'esperienza utente attesa.

5. **Pre-hijacking dell'account (registrazione con email altrui)**:
   - *Problema*: un attaccante registra l'email di una vittima con una password propria; l'account resta `pending_verification`. Se la vittima accede poi con Google, l'account non deve restare apribile con la password dell'attaccante.
   - *Decisione adottata*: alla promozione di un account `pending_verification` tramite Google, `password_hash` viene azzerato, `auth_provider` diventa `'google'` e i token di verifica pendenti vengono invalidati (AC-US01-07, Scenario 8b). Per un account già `active` il collegamento resta automatico, perché l'email era già stata verificata dal titolare.
   - *Rischio residuo*: se la vittima clicca il link di verifica ricevuto da una registrazione altrui, l'account diventa `active` con la password dell'attaccante. La mitigazione richiede il recupero password self-service (fuori scope dell'epica `autenticazione`) e va valutata quando verrà introdotto.
