# Specifica Tecnica: US-04 — Gestione della privacy e autorizzazione dati

## 1. Informazioni Generali

- **Epica**: `gestione_account` (`specs/gestione_account/intent.md`)
- **User Story**: `US-04` (`RF3`, `UC4`, Backlog Sprint 1)
- **Titolo**: Gestione della privacy e autorizzazione dati
- **Attori Coinvolti**:
  - `Utente registrato (Cittadino)`: consulta lo stato corrente dei consensi privacy, concede o revoca autonomamente e in modo granulare l'uso della posizione GPS e l'inclusione dei propri dati nei flussi aggregati comunali.
  - `Operatore comunale`: non fruitore della navigazione con tracciamento; l'accesso alle funzioni di gestione consensi è inibito dal controllo RBAC.
  - `Modulo Navigazione / Frontend`: adatta istantaneamente il comportamento dell'applicazione allo stato del consenso GPS (disabilitazione tracking live, fallback a navigazione con partenza manuale).
  - `Sistema di Analisi Comunale (RF9)`: rispetta categoricamente il flag del consenso statistico escludendo i dati degli utenti dissenzienti dalle elaborazioni aggregate.
- **Obiettivo**: Garantire la piena conformità al Regolamento Generale sulla Protezione dei Dati (GDPR - Regolamento UE 2016/679, in particolare Artt. 6, 7 e 25), offrendo al cittadino un controllo trasparente, granulare, dimostrabile e reversibile sull'uso dei propri dati personali (geolocalizzazione in tempo reale) e sul contributo informativo alle analisi della mobilità urbana per il Comune di Trento (`RF9`, `RNF5`).

---

## 2. Criteri di Accettazione Dettagliati (AC-US04)

- **`AC-US04-01` (Consultazione dello stato dei consensi privacy)**:
  - L'utente registrato con ruolo `citizen` e sessione attiva valida (`auth_token` HTTP-only) può accedere in lettura ai propri consensi correnti: `consentGps`, `consentAggregateAnalytics` e il timestamp dell'ultimo aggiornamento `updatedAt`.
  - Non vengono esposti dati sensibili né log interni non pertinenti.
  - Tentativi di accesso non autenticati restituiscono `401 Unauthorized`.
  - Tentativi di accesso da account con ruolo non cittadino (es. `operator`) restituiscono `403 Forbidden`.

- **`AC-US04-02` (Concessione e modifica granulare dei consensi)**:
  - L'utente cittadino può aggiornare indipendentemente o congiuntamente i consensi `consentGps` e `consentAggregateAnalytics` tramite l'endpoint dedicato `PUT /api/user/privacy-consents`.
  - Ciascun consenso è un valore booleano esplicito (`true` / `false`); il corpo della richiesta può contenere uno o entrambi i campi (la mancata trasmissione di un campo ne preserva lo stato preesistente).
  - L'aggiornamento viene persistito immediatamente a database, aggiorna il timestamp `updated_at` e produce una registrazione di audit a norma GDPR Art. 7(1).

- **`AC-US04-03` (Revoca e applicazione immediata del consenso GPS a runtime)**:
  - La revoca del consenso `consentGps` (`false`) ha effetto immediato: il frontend arresta qualsiasi monitoraggio o polling continuo della posizione (`navigator.geolocation.clearWatch()`), chiude gli stream o socket di posizione live e disattiva il ricalcolo automatico della posizione durante il tragitto.
  - L'applicazione non memorizza coordinate GPS né invia heartbeat georeferenziati al server quando `consentGps` è disattivato.

- **`AC-US04-04` (Degradazione controllata e fallback su revoca o diniego GPS)**:
  - Quando `consentGps` è revocato a livello di profilo, o qualora il permesso di geolocalizzazione HTML5 del dispositivo/browser risulti negato o non concesso (`PERMISSION_DENIED` o `dismissed`), l'applicazione informa chiaramente l'utente con feedback accessibile e non bloccante (`RNF12`, `RNF9`).
  - L'applicazione garantisce la piena fruibilità della pianificazione e consultazione dell'itinerario e della mappa (`RF1`, `RF11`), consentendo all'utente di selezionare manualmente il punto di partenza (digitazione indirizzo o tocco su mappa), inibendo la guida con tracciamento continuo in tempo reale.

- **`AC-US04-05` (Revoca del consenso dati aggregati ed esclusione dalle analisi comunali - RF9)**:
  - Quando `consentAggregateAnalytics` è impostato su `false`, i sistemi di backend e i flussi di ingestione escludono tassativamente qualsiasi evento, traccia di spostamento o metrica generata da quell'utente dalle pipeline batch o query analitiche destinate alla dashboard del Comune di Trento (`RF9`, `RNF5`).
  - L'utente è informato chiaramente sul valore civico del dato statistico (analisi della sicurezza dei percorsi) e sulla sua natura rigorosamente anonimizzata, senza che la mancata autorizzazione precluda l'uso ordinario dell'app.

- **`AC-US04-06` (Audit trail GDPR Art. 7 e segregazione dei ruoli)**:
  - Ogni variazione di stato di ciascun consenso viene memorizzata in modo permanente in una tabella di audit (`privacy_consent_audit_logs`) con indicazione dell'identificativo utente, tipo di consenso, vecchio e nuovo valore, timestamp e metadati di connessione pseudonimizzati. Alla cancellazione dell'account (US-03) i record di audit non sono eliminati: restano conservati in forma dissociata per 24 mesi (vedi §6, punto 4).
  - L'accesso e la gestione dei consensi è strettamente circoscritta all'utente titolare della sessione (divieto di IDOR); gli operatori comunali (`operator`) non possono gestire consensi cittadini né possiedono preferenze di geolocalizzazione per il loro ruolo (`403 Forbidden`).

---

## 3. Endpoint Coinvolti

### 3.1. `GET /api/user/privacy-consents`
Restituisce lo stato attuale delle autorizzazioni privacy per l'utente autenticato (cittadino).

- **Metodo**: `GET`
- **Path**: `/api/user/privacy-consents`
- **Autenticazione Richiesta**: Sì (Cookie HTTP-only `auth_token`, ruolo `citizen`, stato utente `active`).
- **Rate Limiting**: Nessun limite specifico (incluso nella policy globale rate limiting).
- **Request Headers**: Nessuno specifico.
- **Risposte HTTP**:
  - **`200 OK`**: Preferenze privacy recuperate con successo.
    ```json
    {
      "success": true,
      "data": {
        "consentGps": true,
        "consentAggregateAnalytics": false,
        "updatedAt": "2026-12-05T09:30:00.000Z"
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
  - **`403 Forbidden`**: Ruolo non autorizzato (es. operatore comunale) o account non attivo.
    ```json
    {
      "success": false,
      "error": {
        "code": "FORBIDDEN_NOT_A_CITIZEN",
        "message": "La gestione delle preferenze privacy per la navigazione è riservata ai cittadini."
      }
    }
    ```

---

### 3.2. `PUT /api/user/privacy-consents`
Aggiorna in modo granulare una o entrambe le autorizzazioni relative alla privacy dell'utente autenticato.

- **Metodo**: `PUT`
- **Path**: `/api/user/privacy-consents`
- **Autenticazione Richiesta**: Sì (Cookie HTTP-only `auth_token`, ruolo `citizen`, stato utente `active`).
- **Rate Limiting**: Max 20 richieste al minuto per utente (`429 Too Many Requests`).
- **Request Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "consentGps": false,
    "consentAggregateAnalytics": true
  }
  ```
- **Regole di Validazione**:
  - `consentGps` (opzionale se non modificato): booleano (`true` o `false`).
  - `consentAggregateAnalytics` (opzionale se non modificato): booleano (`true` o `false`).
  - Almeno uno dei due campi deve essere esplicitamente fornito nel corpo della richiesta JSON.
  - Tipi diversi da booleano (es. stringhe `"true"`, numeri `1`, `null`) vengono rigettati.
- **Risposte HTTP**:
  - **`200 OK`**: Consensi privacy aggiornati con successo.
    ```json
    {
      "success": true,
      "message": "Preferenze sulla privacy aggiornate con successo.",
      "data": {
        "consentGps": false,
        "consentAggregateAnalytics": true,
        "updatedAt": "2026-12-05T10:15:30.000Z"
      }
    }
    ```
  - **`400 Bad Request`**: Dati non validi o corpo della richiesta vuoto.
    ```json
    {
      "success": false,
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "I dati inviati non sono validi.",
        "details": [
          {
            "field": "consentGps",
            "message": "Il valore di consentGps deve essere un booleano (true o false)."
          }
        ]
      }
    }
    ```
  - **`401 Unauthorized`**: Cookie assente o sessione JWT scaduta/non valida.
  - **`403 Forbidden`**: Tentativo di modifica da parte di utente con ruolo non consentito (`operator`) o account disabilitato.
    ```json
    {
      "success": false,
      "error": {
        "code": "FORBIDDEN_NOT_A_CITIZEN",
        "message": "Operazione non consentita per il ruolo dell'utente corrente."
      }
    }
    ```
  - **`429 Too Many Requests`**: Superata la soglia di frequenza di modifica consentita.

---

### 3.3. `GET /api/user/privacy-consents/history`
Permette al cittadino di consultare lo storico delle modifiche apportate ai propri consensi privacy, per trasparenza e conformità al diritto di accesso GDPR (Art. 15).

- **Metodo**: `GET`
- **Path**: `/api/user/privacy-consents/history`
- **Autenticazione Richiesta**: Sì (Cookie HTTP-only `auth_token`, ruolo `citizen`, stato utente `active`).
- **Query Parameters**:
  - `limit` (opzionale, default: 20, max: 50): numero di record da restituire.
  - `offset` (opzionale, default: 0): scostamento per paginazione.
- **Risposte HTTP**:
  - **`200 OK`**: Storico dei consensi recuperato con successo.
    ```json
    {
      "success": true,
      "data": {
        "history": [
          {
            "id": "e98e4f1a-b3c2-482a-a92c-0e86b3a0c5f1",
            "consentType": "gps",
            "oldValue": true,
            "newValue": false,
            "changedAt": "2026-12-05T10:15:30.000Z"
          },
          {
            "id": "f12e4f1a-a1c2-482a-b92c-1e86b3a0c5f2",
            "consentType": "aggregate_analytics",
            "oldValue": false,
            "newValue": true,
            "changedAt": "2026-12-05T10:15:30.000Z"
          }
        ],
        "total": 2
      }
    }
    ```
  - **`401 Unauthorized`**: Sessione mancante o non valida.
  - **`403 Forbidden`**: Utente non autorizzato (`operator`).

---

## 4. Modifiche al Modello Dati

Il modello dei consensi privacy adotta un'architettura dedicata a due tabelle correlate a `users`, isolando le autorizzazioni personali rispetto alla tabella principale di autenticazione e garantendo la tracciabilità a prova di audit GDPR (Art. 7(1)).

### 4.1. Tabella di Stato Consensi: `user_privacy_consents`
Memorizza lo stato attivo corrente dei consensi per ciascun cittadino registrato (relazione 1:1 con `users`).

```sql
CREATE TABLE IF NOT EXISTS user_privacy_consents (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    consent_gps BOOLEAN NOT NULL DEFAULT FALSE,
    consent_aggregate_analytics BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indice di ricerca e integrità
CREATE INDEX IF NOT EXISTS idx_privacy_consents_user ON user_privacy_consents (user_id);
```

### 4.2. Tabella di Audit GDPR: `privacy_consent_audit_logs`
Traccia immutabilmente ogni transizione di stato dei consensi per comprovare la liceità del trattamento, l'assenso informato e la facoltà di revoca garantita all'utente.

```sql
CREATE TABLE IF NOT EXISTS privacy_consent_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL, -- audit conservato in forma dissociata (vedi §6, punto 4)
    consent_type VARCHAR(50) NOT NULL, -- 'gps' oppure 'aggregate_analytics'
    old_value BOOLEAN NULL,            -- NULL al momento dell'inizializzazione del profilo
    new_value BOOLEAN NOT NULL,
    ip_hash VARCHAR(64) NULL,          -- Hash crittografico SHA-256 dell'IP per accountability conforme a minimizzazione dati
    user_agent VARCHAR(255) NULL,      -- User agent sintetico del dispositivo
    changed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_consent_type CHECK (consent_type IN ('gps', 'aggregate_analytics'))
);

CREATE INDEX IF NOT EXISTS idx_privacy_audit_user ON privacy_consent_audit_logs (user_id, changed_at DESC);
CREATE INDEX IF NOT EXISTS idx_privacy_audit_type ON privacy_consent_audit_logs (consent_type, changed_at DESC);
```

### 4.3. Trigger e Integrazione alla Registrazione Utente
All'atto della registrazione di un nuovo utente con ruolo `citizen` (sia tramite email locale in `US-01` sia tramite Google SSO in `US-02`), viene creata una riga iniziale in `user_privacy_consents` con valori conformi al principio di **Privacy by Default** (`FALSE`, `FALSE`).

```sql
-- Trigger o procedura di inserimento automatico consensi predefiniti alla registrazione cittadino
CREATE OR REPLACE FUNCTION initialize_citizen_privacy_consents()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.role = 'citizen' THEN
        INSERT INTO user_privacy_consents (user_id, consent_gps, consent_aggregate_analytics)
        VALUES (NEW.id, FALSE, FALSE)
        ON CONFLICT (user_id) DO NOTHING;

        -- Registrazione evento iniziale di consenso predefinito
        INSERT INTO privacy_consent_audit_logs (user_id, consent_type, old_value, new_value)
        VALUES 
            (NEW.id, 'gps', NULL, FALSE),
            (NEW.id, 'aggregate_analytics', NULL, FALSE);
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_init_privacy ON users;
CREATE TRIGGER trg_users_init_privacy
AFTER INSERT ON users
FOR EACH ROW
EXECUTE FUNCTION initialize_citizen_privacy_consents();
```

---

## 5. Scenari Given-When-Then (BDD / Gherkin)

### Scenario 1: Consultazione consensi privacy da parte di un cittadino attivo
- **Riferimento AC**: `AC-US04-01`
- **Given** un utente autenticato con ruolo `"citizen"`, id `"d290f1ee-6c54-4b01-90e6-d701748f0851"` e stato `"active"`
- **And** nella tabella `user_privacy_consents` sono memorizzati `consent_gps = true` e `consent_aggregate_analytics = false`
- **When** il client invia una richiesta `GET /api/user/privacy-consents` con cookie `auth_token` valido
- **Then** il sistema risponde con status HTTP `200 OK`
- **And** il corpo della risposta contiene `consentGps: true`, `consentAggregateAnalytics: false` e il relativo timestamp ISO `updatedAt`.

---

### Scenario 2: Tentativo di consultazione senza cookie di sessione valido
- **Riferimento AC**: `AC-US04-01`
- **Given** una richiesta priva del cookie `auth_token` o con JWT scaduto o manomesso
- **When** viene inviata la richiesta `GET /api/user/privacy-consents`
- **Then** il sistema risponde con status HTTP `401 Unauthorized`
- **And** il corpo della risposta contiene il codice errore `"UNAUTHORIZED"`
- **And** non viene restituito alcun dato sul profilo o sui consensi.

---

### Scenario 3: Aggiornamento congiunto di entrambi i consensi
- **Riferimento AC**: `AC-US04-02`, `AC-US04-06`
- **Given** un utente cittadino autenticato avente `consent_gps = false` e `consent_aggregate_analytics = false`
- **When** invia una richiesta `PUT /api/user/privacy-consents` con payload:
  ```json
  {
    "consentGps": true,
    "consentAggregateAnalytics": true
  }
  ```
- **Then** il sistema risponde con status HTTP `200 OK`
- **And** a database la tabella `user_privacy_consents` registra `consent_gps = true` e `consent_aggregate_analytics = true`
- **And** la tabella `privacy_consent_audit_logs` inserisce due nuovi record di audit (`gps: false -> true`, `aggregate_analytics: false -> true`) con timestamp aggiornato.

---

### Scenario 4: Aggiornamento granulare di un singolo consenso (modifica isolata)
- **Riferimento AC**: `AC-US04-02`
- **Given** un cittadino autenticato avente `consent_gps = true` e `consent_aggregate_analytics = false`
- **When** invia una richiesta `PUT /api/user/privacy-consents` con payload:
  ```json
  {
    "consentAggregateAnalytics": true
  }
  ```
- **Then** il sistema risponde con status HTTP `200 OK`
- **And** il record in `user_privacy_consents` aggiorna `consent_aggregate_analytics` a `true` mantenendo `consent_gps = true` invariato
- **And** viene creata una singola riga di audit per il tipo `aggregate_analytics`.

---

### Scenario 5: Validazione payload con tipi non conformi o corpo vuoto
- **Riferimento AC**: `AC-US04-02`
- **Given** un utente cittadino autenticato
- **When** invia una richiesta `PUT /api/user/privacy-consents` con payload non conforme:
  ```json
  {
    "consentGps": "abilita_posizione"
  }
  ```
- **Then** il sistema risponde con status HTTP `400 Bad Request`
- **And** il codice di errore restituito è `"VALIDATION_ERROR"`
- **And** lo stato dei consensi a database rimane inalterato.

---

### Scenario 6: Revoca immediata del consenso GPS durante la sessione utente
- **Riferimento AC**: `AC-US04-03`, `AC-US04-04`
- **Given** un cittadino autenticato con `consent_gps = true` attivo e navigazione web aperta
- **When** l'utente imposta il toggle a `false` e il client esegue `PUT /api/user/privacy-consents` con `{"consentGps": false}`
- **Then** il sistema risponde con status HTTP `200 OK`
- **And** il frontend cancella immediatamente l'osservatore della geolocalizzazione `navigator.geolocation.clearWatch()`
- **And** il sistema inibisce qualsiasi trasmissione di coordinate live al server
- **And** l'interfaccia visualizza un messaggio informativo indicando che la guida in tempo reale è disattivata.

---

### Scenario 7: Navigazione degradata trasparente su revoca GPS o diniego del browser
- **Riferimento AC**: `AC-US04-04`
- **Given** un cittadino autenticato con `consent_gps = false` (oppure con `consent_gps = true` ma con permesso geolocalizzazione HTML5 negato nel browser)
- **When** l'utente accede alla funzionalità di pianificazione percorso (`UC5`)
- **Then** l'interfaccia non tenta di acquisire le coordinate GPS correnti
- **And** mostra un banner informativo accessibile: *"Geolocalizzazione disattivata. Inserisci manualmente il punto di partenza sulla mappa o digita l'indirizzo."*
- **And** il calcolo e il confronto delle alternative di sicurezza (`RF1`, `RF7`) funzionano regolarmente a partire dall'indirizzo o punto manuale inserito.

---

### Scenario 8: Revoca del consenso per analisi aggregate ed esclusione dai flussi comunali
- **Riferimento AC**: `AC-US04-05`
- **Given** un cittadino autenticato che revoca il consenso inviando `{"consentAggregateAnalytics": false}`
- **When** l'utente esegue percorsi, seleziona alternative o naviga pedonalmente nell'area di Trento
- **Then** il backend contrassegna i log di telemetria dell'utente come esclusi dall'aggregazione (`excluded_from_analytics = true`)
- **And** i job periodici di aggregazione per la dashboard comunale (`RF9`) scartano sistematicamente qualsiasi dato generato da quell'utente.

---

### Scenario 9: Tentativo di consultazione o aggiornamento consensi da parte di un Operatore Comunale
- **Riferimento AC**: `AC-US04-06`
- **Given** un utente autenticato con ruolo `"operator"` (incaricato della moderazione segnalazioni o analisi del Comune)
- **When** invia una richiesta `GET /api/user/privacy-consents` o `PUT /api/user/privacy-consents`
- **Then** il sistema risponde con status HTTP `403 Forbidden`
- **And** il codice errore restituito è `"FORBIDDEN_NOT_A_CITIZEN"`
- **And** nessuna modifica o consultazione di consensi viene eseguita.

---

### Scenario 10: Consultazione dello storico consensi per trasparenza GDPR (Audit Trail)
- **Riferimento AC**: `AC-US04-06`
- **Given** un cittadino autenticato che ha precedentemente modificato due volte le proprie preferenze privacy
- **When** invia una richiesta `GET /api/user/privacy-consents/history`
- **Then** il sistema risponde con status HTTP `200 OK`
- **And** restituisce l'elenco cronologico delle variazioni con `consentType`, `oldValue`, `newValue` e `changedAt`
- **And** i record corrispondono esattamente a quelli archiviati nella tabella `privacy_consent_audit_logs` per quell'utente.

---

### Scenario 11: Isolamento IDOR e protezione dei dati tra utenti
- **Riferimento AC**: `AC-US04-01`, `AC-US04-02`, `RNF13`
- **Given** un utente cittadino `"User A"` autenticato con cookie `auth_token`
- **When** l'utente tenta di passare parametri query o manipolare intestazioni per leggere o alterare i consensi di `"User B"`
- **Then** il backend ignora qualsiasi identificativo fornito dal client e ricava `userId` esclusivamente dal payload crittografato del JWT verificato
- **And** è tecnicamente impossibile accedere o modificare i consensi di un altro utente.

---

## 6. Aree di Concern e Decisioni Aperte

Di seguito vengono evidenziati i vincoli, le possibili ambiguità e i punti architetturali critici che richiedono una decisione formale prima dell'implementazione:

1. **Rapporto Gerarchico tra Consenso Applicativo (`consent_gps`) e Permesso Hardware/Browser (HTML5 API)**:
   - **Contesto**: La geolocalizzazione richiede due livelli di autorizzazione indipendenti:
     1. Il consenso privacy memorizzato nel profilo Faro (`consent_gps`).
     2. Il permesso concesso dall'utente al browser/dispositivo per il dominio web (`navigator.permissions.query({ name: 'geolocation' })`).
   - **Ambiguità**: Se `consent_gps` è `true` nel database, ma l'utente rifiuta il prompt del browser (o disattiva il GPS dal dispositivo), come deve reagire il sistema? Viceversa, se l'utente acconsente al prompt del browser ma `consent_gps` è `false` nel profilo Faro?
   - **Decisione Raccomandata**: Adottare una **gerarchia rigida a due porte (AND logico)**:
     - Il consenso applicativo Faro (`consent_gps`) è un prerequisito assoluto: se è `false`, il client frontend **non deve nemmeno invocare** `navigator.geolocation` né mostrare il prompt nativo del browser.
     - Se `consent_gps` è `true`, il client richiede il permesso al browser. Se il browser risponde con `PERMISSION_DENIED` o timeout, il sistema attiva la navigazione degradata manuale (Scenario 7) senza alterare a database il valore di `consent_gps` (poiché la scelta dell'utente nel profilo resta favorevole, ma è bloccata a livello di dispositivo/browser).

2. **Politica di Opt-In vs Privacy by Default alla Registrazione (GDPR Art. 25 & Art. 7)**:
   - **Contesto**: Ai sensi dell'Art. 25 GDPR (Privacy by Default), i consensi a trattamenti accessori non indispensabili al contratto base non possono essere attivi per impostazione predefinita né pre-selezionati.
   - **Punto di decisione**: Durante la registrazione utente (`US-01`, sia per account locali sia per Google SSO), i toggle dei consensi privacy devono comparire come opzioni non spuntate nel form, oppure l'account viene creato con consensi disattivati (`false`, `false`) e l'applicazione propone un modale informativo contestuale al primo avvio della navigazione?
   - **Raccomandazione Adottata**: 
     - L'account nasce a database con `consent_gps = FALSE` e `consent_aggregate_analytics = FALSE` (trigger `trg_users_init_privacy`), sia per la registrazione locale sia per Google SSO.
     - Il form di registrazione di `US-01` non contiene toggle di consenso (nessuna modifica al payload di `POST /api/auth/register`).
     - Al primo accesso di ogni cittadino, indipendentemente dal metodo di registrazione, il frontend mostra un banner/card non invasivo per configurare le preferenze di geolocalizzazione e di condivisione dei dati aggregati prima di avviare il primo percorso.

3. **Efficacia della Revoca per Dati Aggregati (`consent_aggregate_analytics`) sui Dataset Storici**:
   - **Contesto**: Il requisito `RF9` impone l'aggregazione anonima dei dati di transito e dei problemi urbani per la pianificazione comunale. Il requisito `RNF5` vieta la ricostruzione dei percorsi individuali.
   - **Conflitto/Ambiguità**: Se un cittadino che ha concesso per 6 mesi il consenso ai dati aggregati decide di revocarlo (`consent_aggregate_analytics = false`), la revoca si applica solo ai percorsi e agli eventi futuri, o comporta lo scorporo retroattivo dai dataset statistici comunali?
   - **Chiarimento Tecnico-Legale**: Poiché le aggregazioni per il Comune sono *rigorosamente anonime ed elaborate ex ante tramite k-anonymity e aggregazione per cella territoriale/oraria* (`RNF5`), è tecnicamente impossibile e contrario ai principi di anonimizzazione risalire ai record originari per espungerli. La specifica stabilisce formalmente che la revoca ha **effetto immediato esclusivamente sui flussi e sui dati generati dal momento della revoca in poi**. I dati storici aggregati non contengono dati personali e restano validi.

4. **Diritto all'Oblio (`DELETE /api/user/account`) vs Dimostrabilità del Consenso (GDPR Art. 7(1))**:
   - **Contesto**: Quando un cittadino elimina il proprio account (`US-03`, `DELETE /api/user/account`), il Diritto all'Oblio (GDPR Art. 17) richiede la distruzione dei dati personali. Tuttavia, l'Art. 7(1) impone al titolare di poter dimostrare la liceità del trattamento effettuato durante la vita dell'account in caso di controlli dell'autorità garante.
   - **Punto di decisione**: I record nella tabella `privacy_consent_audit_logs` devono essere eliminati a cascata (`ON DELETE CASCADE`) oppure conservati in forma dissociata/anonima?
   - **Raccomandazione Adottata**: I record di audit vengono conservati per un periodo conforme ai termini di prescrizione legale (es. 24 mesi) dissociando l'utente: la chiave esterna su `users(id)` viene valorizzata a `NULL` (o collegata a un identificativo fittizio irreversibile) e l'`ip_hash` preserva la conformità senza rivelare l'identità della persona fisica. **Decisione adottata: conservazione dissociata** (`user_id` nullable, `ON DELETE SET NULL`); DDL (§4.2) e plan sono allineati. Poiché la cancellazione di US-03 è logica (la riga `users` resta, pseudonimizzata), i record restano collegati a un identificativo non re-identificabile. Alternativa scartata: `ON DELETE CASCADE`, che eliminerebbe la prova del consenso (Art. 7(1)).

5. **Trattamento degli Utenti Non Registrati (Ospiti)**:
   - **Contesto**: I requisiti `RF1`, `RF6` e `RF11` consentono l'uso della navigazione e della consultazione anche agli utenti non registrati.
   - **Ambiguità**: Gli utenti ospiti devono avere un meccanismo di persistenza consensi privacy?
   - **Chiarimento**: Gli utenti non registrati non dispongono di un record a database né di un identificativo persistente. Il consenso per la geolocalizzazione per gli utenti ospiti viene gestito in modo del tutto effimero e stateless via browser (HTML5 Geolocation permission) e non viene salvato a sistema alcun dato personale. La storia `US-04` e i relativi endpoint si applicano tassativamente ed esclusivamente agli utenti registrati con ruolo `citizen`.