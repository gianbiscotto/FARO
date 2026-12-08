# Intent dell'Epica: Gestione Account (`gestione_account`)

## 1. Obiettivo dell'Epica
Fornire agli utenti registrati della piattaforma Faro il pieno controllo sui propri dati di profilo e sulle autorizzazioni relative alla privacy, in stretta conformità ai principi del Regolamento Generale sulla Protezione dei Dati (GDPR - Regolamento UE 2016/679) e ai requisiti funzionali del progetto.

L'epica è considerata **completa** quando:
- Un utente registrato (cittadino o operatore comunale) può consultare in qualsiasi momento i dati associati al proprio account (nickname, email, ruolo, stato di autenticazione e provider, lingua preferita).
- Un utente registrato può modificare i dati consentiti del profilo (nickname, lingua preferita tra IT, EN e DE; email per gli utenti con credenziali locali), garantendo l'unicità dei dati e proteggendo il cambio email tramite un processo di verifica a doppio fattore con token temporaneo.
- Un utente (cittadino) può consultare, concedere e revocare in modo granulare e indipendente i consensi privacy relativi a:
  1. Utilizzo della posizione GPS in tempo reale (necessario per navigazione dinamica, ricalcolo e avvisi di prossimità);
  2. Condivisione dei dati di spostamento in forma aggregata e anonimizzata per le finalità statistiche e pianificatorie del Comune di Trento (RF9).
- Il sistema reagisce coerentemente alla revoca o al rifiuto dei permessi, disattivando in sicurezza le funzioni che richiedono la geolocalizzazione live senza bloccare le funzionalità di consultazione o navigazione con partenza manuale.
- Un cittadino può esercitare il diritto all'oblio (GDPR Art. 17) richiedendo la cancellazione del proprio account tramite procedura protetta (password per gli account locali, conferma testuale `ELIMINA` per gli account Google; non consentita agli operatori), ottenendo la cancellazione logica/anonimizzazione irreversibile dei propri dati personali e la dissociazione dei contributi storici (segnalazioni) per tutelare l'interesse pubblico della sicurezza urbana.

---

## 2. Riferimenti Normativi e Requisiti di Progetto

- **Requisiti Funzionali**:
  - `RF3` — *Registrazione e gestione del profilo utente*: consultazione e aggiornamento dei dati del profilo; verifica di unicità dell'email; concessione e revoca dell'uso di posizione e dati anonimizzati.
  - `RF2` — *Accesso al sistema*: verifica dell'identità e sessione autenticata per accedere all'area di gestione del profilo.
  - `RF9` — *Analisi aggregata per il Comune*: rispetto del consenso utente per l'inclusione delle tracce/dati nelle elaborazioni aggregate e anonime del territorio comunale.
- **Requisiti Non Funzionali**:
  - `RNF5` — *Privacy e protezione dei dati*: conformità al GDPR (artt. 6, 7, 15, 16, 17), minimizzazione dei dati raccolti, granularità dei consensi e assoluta protezione dell'anonimato.
  - `RNF6` — *Lingua e localizzazione*: memorizzazione della preferenza linguistica dell'utente (`it`, `en`, `de`) e aggiornamento coerente di testi, messaggi di notifica ed email di servizio.
  - `RNF8` — *Compatibilità e responsive*: interfaccia di gestione profilo e pannello privacy fruibili da dispositivi mobili a partire da 360px di larghezza senza scroll orizzontale.
  - `RNF9` — *Accessibilità*: conformità WCAG 2.1 livello AA per form, switch/toggle dei consensi e dialoghi modali di conferma.
  - `RNF12` — *Feedback ed errori*: notifica immediata sull'esito dei salvataggi, messaggi di validazione chiari e localizzati, preservazione dei dati inseriti in caso di errore di rete.
  - `RNF13` — *Sicurezza e controllo degli accessi*: accesso alle API consentito esclusivamente tramite cookie di sessione HTTP-only protetto; divieto assoluto di modificare profili altrui (IDOR prevention); conferma credenziali per operazioni critiche (cambio email, cancellazione account).
- **Use Case collegati**:
  - `UC3` — *Consultare e modificare il proprio profilo* (Attore: Utente registrato, RF3)
  - `UC4` — *Gestire le autorizzazioni relative ai propri dati* (Attore: Utente registrato, RF3)
- **User Story incluse**:
  - `US-03` — *Gestione del profilo* (`RF3`, `UC3`, SP: 4, Dipende da: `US-02`)
  - `US-04` — *Gestione della privacy e autorizzazione dati* (`RF3`, `UC4`, SP: 8, Dipende da: `US-02`)

---

## 3. Attori e Ruoli

| Ruolo / Attore | Descrizione e Privilegi nell'Epica |
|---|---|
| **Utente registrato (Cittadino)** | Accede alla schermata di gestione profilo e impostazioni privacy. Può visualizzare e modificare nickname e lingua preferita; può aggiornare l'email (se account locale) previa verifica via link; gestisce i consensi per GPS e dati aggregati; può eliminare il proprio account. |
| **Operatore comunale** | Può consultare il proprio profilo e aggiornare la propria lingua preferita. L'indirizzo email e il ruolo amministrativo sono vincolati alle policy di provisioning dell'ente. Non è soggetto ai consensi GPS/tracciamento cittadino in quanto non fruitore della navigazione pedonale con tracciamento. |
| **Utente non registrato** | Non ha accesso alla gestione del profilo né al salvataggio permanente delle preferenze privacy a database; le preferenze di navigazione e geolocalizzazione restano effimere a livello di sessione browser (API Geolocation HTML5). |

---

## 4. Scope dell'Epica

### In Scope
1. **Consultazione Profilo Utente (`US-03`)**:
   - Endpoint e interfaccia per visualizzare i dettagli dell'account: nickname, email, lingua preferita, ruolo (`citizen` / `operator`), provider di autenticazione (`local` / `google`), data di registrazione e data ultimo aggiornamento.
2. **Aggiornamento Dati Anagrafici e Preferenze (`US-03`)**:
   - Modifica del `nickname` (con validazione formato, lunghezza 3-30 caratteri alfanumerici, e controllo di unicità case-insensitive).
   - Modifica della lingua preferita dell'interfaccia (`preferred_language`: `it`, `en`, `de`), con applicazione immediata dell'internazionalizzazione.
3. **Flusso Sicuro di Aggiornamento Email (`US-03`)**:
   - Richiesta di cambio email per utenti con credenziali locali (non consentita o disabilitata per utenti federati con Google SSO).
   - Validazione formato e unicità della nuova email.
   - Generazione di un token temporaneo crittografico dedicato al cambio email (valido 24 ore) e invio link di conferma al **nuovo** indirizzo email.
   - Mantenimento dell'indirizzo email originario come attivo fino alla conferma del nuovo indirizzo via link.
   - Attivazione della nuova email solo all'atto della validazione del token.
4. **Gestione Granulare dei Consensi Privacy (`US-04`)**:
   - Consultazione dello stato corrente dei consensi memorizzati a database con timestamp di aggiornamento. Alla registrazione entrambi i consensi sono `FALSE` (privacy by default); al primo accesso il frontend mostra un banner per configurarli.
   - **Consenso GPS (`consent_gps`)**: Autorizzazione all'acquisizione e monitoraggio della posizione per navigazione live, ricalcolo tragitto e avvisi sulle segnalazioni in prossimità.
   - **Consenso Dati Aggregati Comunali (`consent_aggregate_analytics`)**: Autorizzazione all'inclusione dei dati di percorrenza e utilizzo in dataset aggregati e rigorosamente anonimi a supporto delle analisi comunali (`RF9`).
   - Meccanismo di revoca istantanea: possibilità di revocare ciascun consenso in qualsiasi momento con impatto immediato sui servizi di backend e frontend.
   - Comportamento degradato trasparente: se `consent_gps` è disattivato o negato dal browser, l'applicazione informa chiaramente l'utente e permette la navigazione statica con punto di partenza inserito manualmente, inibendo il tracking continuo.
5. **Cancellazione Account e Diritto all'Oblio (GDPR Art. 17)**:
   - Procedura self-service di eliminazione account protetta da richiesta di conferma password (per utenti locali) o conferma testuale esplicita `confirmationText: "ELIMINA"` (per utenti Google SSO).
   - Soft delete con anonimizzazione: marcatura dell'utente come `deleted`, cancellazione irreversibile di email, password_hash, nickname e associazione Google.
   - Dissociazione delle segnalazioni pubblicate (`reports.author_user_id = NULL`) per preservare la mappa dei pericoli a tutela della collettività e della sicurezza pubblica.
   - Invalidazione immediata della sessione attiva (cancellazione cookie di autenticazione).

### Out of Scope (rimandato ad altre epiche)
- Modifica password ordinaria o recupero credenziali dimenticate (gestito in `autenticazione` con `/api/auth/change-password` e flussi correlati).
- Gestione delle NoGoZone personali (`nogozone` — US-23).
- Gestione dei gruppi Tandem dell'utente (`tandem` — US-16 … US-20).
- Moderazione e visualizzazione delle segnalazioni inviate dall'utente (`notifiche` — US-11 … US-15).

---

## 5. Vincoli Architetturali e Tecnologici

1. **Stack Tecnologico**:
   - Backend Node.js 20+ LTS con Express 5.
   - Database PostgreSQL 16+ con accesso diretto tramite driver nativo `pg` e connection pool (`pg.Pool`), secondo il Repository Pattern (nessun ORM).
   - Sessione autenticata tramite cookie HTTP-Only `auth_token` con flag `SameSite=Strict` e `Secure` in ambiente di produzione.
2. **Integrità e Sicurezza dei Dati**:
   - Accesso alle API di profilo circoscritto strettamente all'utente proprietario della sessione (estrazione dell'identificativo utente dal claim `sub` del payload verificato del JWT; nessun parametro `id` accettabile liberamente dal client per prevenire IDOR).
   - Ricerche e vincoli di unicità su nickname ed email gestiti in modalità case-insensitive (`LOWER(email)`, `LOWER(nickname)`).
3. **GDPR, Consensi e Audit Trail**:
   - Archiviazione esplicita dei consensi privacy con tracciamento temporale (`updated_at`) e audit trail per comprovare la conformità al GDPR (Art. 7 - Condizioni per il consenso), conservato in forma dissociata (24 mesi) anche dopo la cancellazione dell'account.
   - Diritto alla revoca facile quanto la concessione: le modifiche ai toggle di consenso non richiedono passaggi complessi o conferme ingiustificate.
4. **Resilienza e Feedback Utente**:
   - Rispetto di `RNF12`: tutte le modifiche ai dati o ai consensi restituiscono feedback visivo immediato (< 1s) o spinner di caricamento in caso di latenza.
   - Salvataggio parziale protetto: se l'utente modifica nickname e lingua contemporaneamente e uno dei due fallisce la validazione, l'interfaccia evidenzia chiaramente l'errore senza resettare i dati corretti.

---

## 6. Flussi Principali di Dominio

### 6.1. Consultazione e Aggiornamento Profilo (Nickname e Lingua)
```
[ Utente Autenticato ]
        │
        ▼
[ GET /api/user/profile ] ──────► Valida Cookie JWT
        │                         Restituisce: nickname, email,
        │                         preferred_language, role, auth_provider
        ▼
[ Form Modifica Profilo ]
        │ (Modifica Nickname / Lingua)
        ▼
[ PUT /api/user/profile ] ──────► Valida formato e unicità nickname
        │                         Aggiorna record 'users'
        ▼
[ Risposta 200 OK ] ────────────► Feedback successo + aggiorna UI/lingua
```

### 6.2. Aggiornamento Indirizzo Email (Account Locale)
```
[ Utente Autenticato (Local) ]
        │
        ▼
[ Richiesta Cambio Email ]
  - Inserisce: nuova_email, password_attuale
        │
        ▼
[ POST /api/user/email/change-request ]
        ├── Password errata? ────────────► Errore 401 Unauthorized
        ├── Email duplicata? ────────────► Errore 409 Conflict
        └── OK: Crea record in 'email_change_requests' (token SHA-256, exp 24h)
            Invia email con link di conferma a 'nuova_email'
        │
        ▼
[ Link Cliccato da nuova_email ]
        │
        ▼
[ POST /api/user/email/confirm-change ]
        ├── Token non valido o scaduto? ─► Errore 400 / 410
        └── Token valido ───────────────► Aggiorna email su 'users'
                                          Invalida token
                                          Email ora attiva
```

### 6.3. Gestione Consensi Privacy
```
[ Utente Autenticato (Cittadino) ]
        │
        ▼
[ GET /api/user/privacy-consents ] ──► Restituisce: consent_gps,
        │                              consent_aggregate_analytics, updated_at
        ▼
[ Toggle Consenso GPS / Dati ]
        │
        ▼
[ PUT /api/user/privacy-consents ] ──► Salva nuovi stati booleani
        │                              Registra data aggiornamento
        ▼
  - Se consent_gps = FALSE: Frontend inibisce tracking continuo GPS e passa a navigazione manuale
  - Se consent_aggregate_analytics = FALSE: Backend esclude le tracce dell'utente dai job analitici
```

### 6.4. Cancellazione Account (Diritto all'Oblio - GDPR Art. 17)
```
[ Utente Autenticato ]
        │
        ▼
[ Richiesta Eliminazione Account ]
  - Input: password di conferma (se provider local) o conferma esplicita (se Google)
        │
        ▼
[ DELETE /api/user/account ]
        ├── Verifica credenziali fallita? ──► Errore 401 Unauthorized
        └── Conferma valida:
              1. Dissocia segnalazioni storiche (author_user_id = NULL)
              2. Rimuove NoGoZone personali
              3. Anonimizza anagrafica utente (stato 'deleted')
              4. Cancella cookie di sessione HTTP-only
              5. Risponde 200 OK con reindirizzamento alla home pubblica
```

---

## 7. Criteri di Accettazione dell'Epica (Definition of Done)

- [ ] **AC-EPIC-ACC-01 (Consultazione Profilo)**: Un utente con sessione attiva può ottenere i dati del proprio account (`nickname`, `email`, `role`, `auth_provider`, `preferred_language`, `created_at`, `updated_at`). Tentativi di accesso non autenticati restituiscono `401 Unauthorized`.
- [ ] **AC-EPIC-ACC-02 (Modifica Dati Profilo)**: L'utente può aggiornare il proprio nickname e la lingua preferita (`it`, `en`, `de`). Il sistema valida il nickname (lunghezza, caratteri ammessi) e ne verifica l'unicità. La lingua scelta si riflette immediatamente sulla sessione e nell'interfaccia.
- [ ] **AC-EPIC-ACC-03 (Richiesta e Conferma Cambio Email)**: Un utente registrato localmente può richiedere la modifica dell'email fornendo la password attuale. Il sistema invia un token temporaneo al nuovo indirizzo. La nuova email sostituisce la precedente solo a seguito dell'avvenuta conferma via token entro 24 ore. Per gli utenti Google SSO la modifica email è disabilitata con messaggio esplicito.
- [ ] **AC-EPIC-ACC-04 (Gestione Consensi Privacy)**: Il cittadino può consultare, concedere e revocare indipendentemente i consensi `consent_gps` e `consent_aggregate_analytics`. Il sistema persiste la scelta a database e aggiorna i permessi in tempo reale.
- [ ] **AC-EPIC-ACC-05 (Fallback Navigazione su Revoca GPS)**: Quando `consent_gps` è revocato o il permesso di geolocalizzazione del browser viene negato, l'applicazione informa chiaramente l'utente e disattiva la guida in tempo reale, consentendo comunque la pianificazione e consultazione con inserimento manuale del punto di partenza.
- [ ] **AC-EPIC-ACC-06 (Esclusione Dati dalle Analisi Comunali)**: La revoca del consenso `consent_aggregate_analytics` esclude tassativamente qualsiasi dato di percorso o evento generato dall'utente dai flussi di aggregazione per la dashboard comunale (`RF9`).
- [ ] **AC-EPIC-ACC-07 (Cancellazione Account e Diritto all'Oblio)**: Il cittadino può eliminare il proprio account fornendo la password attuale (account locale) o la conferma testuale `ELIMINA` (account Google); per gli operatori l'operazione è negata (`403`). L'operazione anonimizza i dati personali dell'utente, rimuove le NoGoZone personali, dissocia le segnalazioni storiche preservandole per la sicurezza della comunità, invalida la sessione ed elimina il cookie di autenticazione.
- [ ] **AC-EPIC-ACC-08 (Test Suite e Affidabilità)**: Copertura dei flussi e dei casi limite (IDOR prevention, email già occupata, token cambio email scaduto, revoca consensi, cancellazione account con segnalazioni collegate) tramite test automatici Jest e Supertest su database PostgreSQL dedicato.
