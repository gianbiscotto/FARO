# Product Backlog — Faro

Indice delle Epiche e delle User Story estratte dal D1 (V1.2), allineato alla struttura del D2 e al workflow Specification-Driven.

> **Nota sulla compilazione:** `SP` (Difficoltà) proviene dal D1 ed è espresso su **scala 1–10** (i valori originali in base 5 sono stati raddoppiati). `Dipende da`, `Sprint`, `Issue` e `Stato` vanno compilati dal Product Owner e dal team durante il Refinement e lo Sprint Planning (collegando le GitHub Issue `#N`).

## Epiche
Ogni epica raggruppa le User Story per area funzionale e corrisponde a una cartella `specs/<epica>/` con il relativo `intent.md` (creato nello sprint in cui entra la prima US dell'epica).

| Epica (`slug`) | Intent (dal D2) | User Story | RF | `intent.md` creato in |
|----------------|-----------------|------------|----|-----------------------|
| `autenticazione` | Registrarsi con email e password (con verifica via link) o con Google, accedere con una sessione sicura e ruoli separati, cambiare la password temporanea dell'operatore al primo accesso. Completa quando registrazione, login e controllo degli accessi funzionano per cittadini e operatori. | US-01, US-02 | RF2, RF3 | Sprint 1 |
| `gestione_account` | Consultare e modificare il profilo (nickname, lingua, email con conferma), gestire i consensi privacy su posizione GPS e dati aggregati, eliminare l'account (diritto all'oblio). Completa quando profilo, consensi ed eliminazione funzionano nel rispetto del GDPR. | US-03, US-04 | RF3 | Sprint 1 |
| `navigazione` | Pianificare percorsi, confrontarli e valutarne la sicurezza. Avviare la navigazione e in caso ricalcolare durante la camminata. | US-05, US-06, US-07, US-08 | RF1, RF6, RF7 | Sprint 4 |
| `notifiche` | Gli utenti possono pubblicare segnalazioni e vengono avvisati di quelle pubblicate da altri utenti. In base ad esse possono decidere se cambiare il proprio percorso. | US-09, US-10, US-11, US-12, US-13, US-14, US-15 | RF4, RF6, RF10, RF11, RF12 | Sprint 2 |
| `tandem` | Gli utenti possono creare o aderire ad un tandem, ovvero un gruppo dove diverse persone fanno un percorso insieme. | US-16, US-17, US-18, US-19, US-20 | RF5 | Sprint 5 |
| `gestione-comunale` | I direttori comunali potranno consultare mappe e dashboard di dati aggregati e anonimi sulle segnalazioni e sulle criticità ricorrenti nelle diverse zone della città. Potranno filtrare i dati aggregati della dashboard per tipologia di criticità e arco temporale in modo da isolare fenomeni specifici e pianificare interventi mirati. | US-21, US-22 | RF9 | Sprint 6 |
| `nogozone` | Gli utenti potranno visualizzare e salvare sulla mappa delle "NoGoZone" personali in modo che il navigatore eviti sempre di farli attraversare tali aree durante il calcolo degli itinerari. | US-23 | RF8 | Sprint 3 |

## Indice del Product Backlog

| ID | User Story | Epica | RF | UC | SP | Dipende da | Sprint | Issue | Stato |
|----|------------|-------|----|----|----|------------|--------|-------|-------|
| US-01 | Registrazione utente tramite email/password o Google | `autenticazione` | RF3 | UC1 | 2 | – | Sprint 1 | #1 | Completata |
| US-02 | Autenticazione e login con ruoli | `autenticazione` | RF2 | UC2 | 2 | US-01 | Sprint 1 | #2 | Completata |
| US-03 | Gestione del profilo | `gestione_account` | RF3 | UC3 | 4 | US-02 | Sprint 1 | #3 | In review |
| US-04 | Gestione della privacy e autorizzazione dati | `gestione_account` | RF3 | UC4 | 8 | US-02 | Sprint 1 | – | Da Fare |
| US-05 | Pianificazione del tragitto | `navigazione` | RF1 | UC5 | 10 | US-23 | Sprint 4 | – | Da Fare |
| US-06 | Valutazione della sicurezza e confronto percorsi | `navigazione` | RF1, RF7 | UC6 | 10 | US-05 | Sprint 4 | – | Da Fare |
| US-07 | Avvio e guida della navigazione | `navigazione` | RF1, RF6 | UC7 | 6 | US-05 | Sprint 4 | – | Da Fare |
| US-08 | Ricalcolo del percorso durante la camminata | `navigazione` | RF6 | UC8 | 10 | US-07 | Sprint 4 | – | Da Fare |
| US-09 | Avvisi e notifiche di segnalazioni in tempo reale | `notifiche` | RF6, RF11 | UC9 | 4 | US-07, US-11 | Sprint 4 | – | Da Fare |
| US-10 | Mappa e consultazione segnalazioni | `notifiche` | RF11 | UC10 | 2 | – | Sprint 2 | – | Da Fare |
| US-11 | Inserimento segnalazione | `notifiche` | RF12 | UC11 | 2 | US-02 | Sprint 2 | – | Da Fare |
| US-12 | Valutazione utilità segnalazioni (feed / anti-spam) | `notifiche` | RF4 | UC12 | 2 | US-02, US-11 | Sprint 2 | – | Da Fare |
| US-13 | Contestazione di un contenuto inappropriato | `notifiche` | RF10 | UC13 | 2 | US-02, US-11 | Sprint 2 | – | Da Fare |
| US-14 | Moderazione segnalazioni (operatore) | `notifiche` | RF10 | UC14 | 2 | US-02, US-11, US-13 | Sprint 2 | – | Da Fare |
| US-15 | Rimozione segnalazioni improprie o non valide (operatore) | `notifiche` | RF10 | UC15 | 2 | US-02, US-11, US-14 | Sprint 2 | – | Da Fare |
| US-16 | Creazione di un gruppo Tandem | `tandem` | RF5 | UC16 | 6 | US-02 | Sprint 5 | – | Da Fare |
| US-17 | Ricerca dei gruppi Tandem compatibili | `tandem` | RF5 | UC17 | 6 | US-16 | Sprint 5 | – | Da Fare |
| US-18 | Adesione a un gruppo Tandem | `tandem` | RF5 | UC18 | 6 | US-16, US-17, US-20 | Sprint 5 | – | Da Fare |
| US-19 | Abbandono di un gruppo Tandem | `tandem` | RF5 | UC19 | 6 | US-18 | Sprint 5 | – | Da Fare |
| US-20 | Consultazione dei dettagli di un Tandem | `tandem` | RF5 | UC20 | 6 | US-16 | Sprint 5 | – | Da Fare |
| US-21 | Consultazione analisi territoriali aggregate (operatore) | `gestione-comunale` | RF9 | UC21 | 6 | US-02, US-11 | Sprint 6 | – | Da Fare |
| US-22 | Filtraggio delle analisi per tipologia e periodo (operatore) | `gestione-comunale` | RF9 | UC22 | 6 | US-02, US-11, US-21 | Sprint 6 | – | Da Fare |
| US-23 | Creazione e gestione NoGoZone personali | `nogozone` | RF8 | UC23 | 6 | US-02 | Sprint 3 | – | Da Fare |

La capacità del team è di 3 membri per 20 story point a sprint. Il valore è una stima di partenza, da sostituire con la velocity misurata alla fine dello Sprint 1. Lo Sprint 1 impegna 16 SP su 20 (US-01 2, US-02 2, US-03 4, US-04 8), con 4 SP di margine.

---

## Schede delle User Story (dal D1)
Ogni User Story contiene gli Acceptance Criteria (`AC-USxx-yy`) da tradurre in scenari HTTP/UI nei file `specs/<epica>/<us-id>-<slug>/spec.md` prima dell'implementazione.

### Epica: `autenticazione`

- **US-01 — Registrazione utente tramite email/password o Google** (`RF3`, `UC1`)
  - *Storia:* Come nuovo utente (cittadino), voglio creare un account tramite email/password o tramite il mio account Google in modo da poter accedere alle funzionalità riservate della piattaforma (es. Tandem, NoGoZone, segnalazioni).
  - *AC:* `AC-US01-01` … `AC-US01-07` (registrazione con verifica email/link temporaneo, registrazione rapida Google, controllo duplicati email/nickname, validazione password e formato).

- **US-02 — Autenticazione e login con ruoli** (`RF2`, `UC2`)
  - *Storia:* Come utente registrato (cittadino o operatore comunale), voglio autenticarmi con email/password o tramite Google in modo da poter accedere alle funzionalità specifiche associate al mio ruolo.
  - *AC:* `AC-US02-01` … `AC-US02-09` (login email/password, blocco account non verificati, messaggio errore generico, primo accesso operatore e cambio password obbligatorio, login Google riservato ai cittadini, verifica sessione e controllo accessi per ruolo, logout con revoca del token, rate limiting sul login).

### Epica: `gestione_account`

- **US-03 — Gestione del profilo** (`RF3`, `UC3`)
  - *Storia:* Come utente registrato, voglio consultare e modificare i dati del mio profilo in modo che i miei dati personali rimangano aggiornati.
  - *AC:* `AC-US03-01` … `AC-US03-07` (lettura dati profilo, modifica nickname e lingua, richiesta e conferma cambio email con token, vincoli per Google SSO e operatori, validazione input e gestione errori, cancellazione account e diritto all'oblio).

- **US-04 — Gestione della privacy e autorizzazione dati** (`RF3`, `UC4`)
  - *Storia:* Come utente (cittadino), voglio concedere o revocare le autorizzazioni relative all'uso della mia posizione GPS e dei miei dati in modo da controllare la mia privacy in conformità al GDPR.
  - *AC:* `AC-US04-01` … `AC-US04-06` (lettura consensi, concessione/revoca consenso posizione e dati anonimi, limitazione funzionalità GPS se revocato o negato dal dispositivo).

### Epica: `navigazione`

- **US-05 — Pianificazione del tragitto** (`RF1`, `UC5`)
  - *Storia:* Come utente, voglio inserire o rilevare una destinazione e un punto di partenza (GPS o manuale) in modo che il sistema possa calcolare e restituirmi i percorsi disponibili.
  - *AC:* `AC-US05-01` … `AC-US05-07` (calcolo percorsi da GPS o partenza manuale, esclusione NoGoZone personali, gestione input non validi, nessun percorso o servizio non disponibile).

- **US-06 — Valutazione della sicurezza e confronto percorsi** (`RF1`, `RF7`, `UC6`)
  - *Storia:* Come utente, voglio confrontare il percorso più rapido con percorsi alternativi basati sul punteggio di sicurezza (illuminazione, attività aperte, afflusso, segnalazioni) in modo da poter scegliere un tragitto sicuro accettando un eventuale tempo aggiuntivo.
  - *AC:* `AC-US06-01` … `AC-US06-06` (visualizzazione tempo stimato, tempo extra e punteggio sicurezza; filtro alternative oltre soglia tempo extra; avviso dati non aggiornati > 30 gg).

- **US-07 — Avvio e guida della navigazione** (`RF1`, `RF6`, `UC7`)
  - *Storia:* Come utente, voglio avviare la navigazione in tempo reale dell'itinerario scelto in modo da poter seguire le indicazioni sulla mappa fino alla destinazione.
  - *AC:* `AC-US07-01` … `AC-US07-07` (riepilogo itinerario, tracking GPS in tempo reale, cambio alternativa prima della partenza, fallback su perdita segnale GPS).

- **US-08 — Ricalcolo del percorso durante la camminata** (`RF6`, `UC8`)
  - *Storia:* Come utente in navigazione, voglio ricevere una proposta di ricalcolo (o richiederla manualmente) se mi allontano dall'itinerario in modo da poter raggiungere la mia destinazione senza perdermi.
  - *AC:* `AC-US08-01` … `AC-US08-06` (rilevamento deviazione e proposta ricalcolo, accettazione/rifiuto senza sovrascrittura, ricalcolo manuale).

### Epica: `notifiche`

- **US-09 — Avvisi e notifiche di segnalazioni in tempo reale** (`RF6`, `RF11`, `UC9`)
  - *Storia:* Come utente in navigazione, voglio ricevere avvisi immediati su nuove segnalazioni comparse lungo il tratto che devo ancora percorrere in modo da poter evitare imprevisti o pericoli improvvisi.
  - *AC:* `AC-US09-01` … `AC-US09-06` (notifica su nuove segnalazioni solo nel tratto rimanente, raggruppamento ordinato, consultazione dettaglio ed esclusione segnalazioni rimosse).

- **US-10 — Mappa e consultazione segnalazioni** (`RF11`, `UC10`)
  - *Storia:* Come utente, voglio consultare le segnalazioni presenti in una determinata area o lungo un itinerario in modo da poter prendere visione dei problemi/criticità segnalati da altri cittadini.
  - *AC:* `AC-US10-01` … `AC-US10-05` (lista e mappa segnalazioni attive per area o percorso, dettaglio segnalazione, esclusione segnalazioni rimosse).

- **US-11 — Inserimento segnalazione** (`RF12`, `UC11`)
  - *Storia:* Come utente, voglio pubblicare una segnalazione posizionandola sulla mappa e aggiungendo i dettagli in modo che gli altri cittadini siano informati di un problema presente sul territorio.
  - *AC:* `AC-US11-01` … `AC-US11-05` (creazione con posizione GPS o da mappa, categoria e descrizione, validazione campi obbligatori, visibilità entro RNF3).

- **US-12 — Valutazione utilità segnalazioni (feed / anti-spam)** (`RF4`, `UC12`)
  - *Storia:* Come utente, voglio esprimere un giudizio sull'utilità di una segnalazione altrui in modo che il sistema possa evidenziare i contenuti attendibili ed evidenziare/isolare lo spam.
  - *AC:* `AC-US12-01` … `AC-US12-04` (voto utilità, modifica voto esistente, blocco su segnalazione rimossa).

- **US-13 — Contestazione di un contenuto inappropriato** (`RF10`, `UC13`)
  - *Storia:* Come utente, voglio contestare una segnalazione ritenuta errata, abusiva o inappropriata in modo che venga inviata alla moderazione per la verifica.
  - *AC:* `AC-US13-01` … `AC-US13-05` (invio contestazione con motivazione obbligatoria verso coda operatori, blocco su contenuto già rimosso).

- **US-14 — Moderazione segnalazioni (operatore)** (`RF10`, `UC14`)
  - *Storia:* Come operatore comunale, voglio esaminare le segnalazioni ricevute e le eventuali contestazioni per validarne l'attendibilità o lasciare in sospeso quelle incomplete, in modo da mantenere affidabile lo stato delle segnalazioni.
  - *AC:* `AC-US14-01` … `AC-US14-05` (coda segnalazioni da esaminare, visualizzazione contestazioni, validazione/mantenimento, sospensione per info insufficienti, avvio rimozione verso UC-15, gestione errori di salvataggio).

- **US-15 — Rimozione segnalazioni improprie o non valide (operatore)** (`RF10`, `UC15`)
  - *Storia:* Come operatore comunale, voglio rimuovere le segnalazioni abusive, false o non più valide in modo che i dati usati per il calcolo dei percorsi e le analisi aggregate rimangano puliti e veritieri.
  - *AC:* `AC-US15-01` … `AC-US15-04` (riepilogo e conferma esplicita, rimozione/invalidazione ed esclusione immediata da percorsi e analisi, annullamento senza modifiche, gestione errori di rimozione).

### Epica: `tandem`

- **US-16 — Creazione di un gruppo Tandem** (`RF5`, `UC16`)
  - *Storia:* Come utente registrato, voglio creare un gruppo Tandem specificando punto di partenza, destinazione e orario in modo che altri utenti possano trovarlo e organizzare il rientro a casa insieme.
  - *AC:* `AC-US16-01` … `AC-US16-05` (inserimento partenza, destinazione e orario, validazione campi obbligatori, pubblicazione per la ricerca).

- **US-17 — Ricerca dei gruppi Tandem compatibili** (`RF5`, `UC17`)
  - *Storia:* Come utente registrato, voglio cercare e filtrare i gruppi Tandem compatibili con la mia rotta e il mio orario in modo da individuare le opzioni disponibili per il rientro.
  - *AC:* `AC-US17-01` … `AC-US17-05` (ricerca per tragitto e fascia oraria, validazione parametri, esito vuoto, aggiornamento su modifica filtri, gestione errori di ricerca).

- **US-18 — Adesione a un gruppo Tandem** (`RF5`, `UC18`)
  - *Storia:* Come utente registrato, voglio unirmi a un Tandem disponibile in modo da potermi coordinare e percorrere il tragitto di rientro insieme al gruppo.
  - *AC:* `AC-US18-01` … `AC-US18-06` (visualizzazione dettaglio e azione adesione, controllo disponibilità e requisiti, aggiornamento membri e conteggio, blocco gruppo pieno/chiuso o già iscritto, gestione errori).

- **US-19 — Abbandono di un gruppo Tandem** (`RF5`, `UC19`)
  - *Storia:* Come utente registrato partecipante a un Tandem, voglio poter lasciare il gruppo in qualsiasi momento in modo da modificare liberamente i miei piani di rientro e aggiornare gli altri membri.
  - *AC:* `AC-US19-01` … `AC-US19-05` (finestra di conferma, rimozione e aggiornamento lista/conteggio membri, annullamento senza modifiche, gestione gruppo non più attivo o errori).

- **US-20 — Consultazione dei dettagli di un Tandem** (`RF5`, `UC20`)
  - *Storia:* Come utente registrato, voglio consultare i dettagli aggiornati di un gruppo Tandem (sia dai risultati di ricerca sia tra quelli a cui partecipo) in modo da verificarne percorso, orario e partecipanti prima o durante l'organizzazione del rientro.
  - *AC:* `AC-US20-01` … `AC-US20-04` (dettagli aggiornati da ricerca, sezione "I miei Tandem", gruppo non più disponibile/annullato, gestione errori di recupero dati).

### Epica: `gestione-comunale`

- **US-21 — Consultazione analisi territoriali aggregate (operatore)** (`RF9`, `UC21`)
  - *Storia:* Come operatore comunale, voglio consultare mappe e dashboard di dati aggregati e anonimi sulle segnalazioni e sulle criticità ricorrenti nelle diverse zone della città in modo da individuare le aree più critiche nel rispetto della privacy dei cittadini.
  - *AC:* `AC-US21-01` … `AC-US21-05` (mappa e panoramica aggregata/anonima GDPR, dettaglio zona/cluster senza re-identificazione, oscuramento sotto soglia anonimato, assenza dati, errori di recupero).

- **US-22 — Filtraggio delle analisi per tipologia e periodo (operatore)** (`RF9`, `UC22`)
  - *Storia:* Come operatore comunale, voglio filtrare i dati aggregati della dashboard per tipologia di criticità e arco temporale in modo da isolare fenomeni specifici e pianificare interventi mirati (es. potenziamento dell'illuminazione o pattugliamenti).
  - *AC:* `AC-US22-01` … `AC-US22-05` (aggiornamento risultati per tipologia e periodo, validazione intervallo temporale, assenza dati per filtri applicati, tutela anonimato su campioni ridotti, errori di elaborazione).

### Epica: `nogozone`

- **US-23 — Creazione e gestione NoGoZone personali** (`RF8`, `UC23`)
  - *Storia:* Come utente registrato, voglio definire, visualizzare e salvare sulla mappa delle "NoGoZone" personali in modo che il navigatore eviti sempre di farmi attraversare tali aree durante il calcolo degli itinerari.
  - *AC:* `AC-US23-01` … `AC-US23-08` (esclusione dal routing, rimozione vincolo all'eliminazione, visualizzazione zone su mappa, salvataggio e creazione multipla, validazione confini, gestione errori e nessun percorso compatibile).
