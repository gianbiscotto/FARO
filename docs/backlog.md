# Product Backlog — Faro

Indice delle Epiche e delle User Story estratte dal D1 (V1.2), allineato alla struttura del D2 e al workflow Specification-Driven.

> **Nota sulla compilazione:** `Prio` (Importanza) e `SP` (Difficoltà) provengono dal D1 e sono espressi su **scala 1–10** (i valori originali in base 5 sono stati raddoppiati). `Dipende da`, `Sprint`, `Issue` e `Stato` vanno compilati dal Product Owner e dal team durante il Refinement e lo Sprint Planning (collegando le GitHub Issue `#N`).

## Epiche
Ogni epica raggruppa le User Story per area funzionale e corrisponde a una cartella `specs/<epica>/` con il relativo `intent.md` (creato nello sprint in cui entra la prima US dell'epica).

| Epica (`slug`) | Descrizione (dal D1) | User Story | RF |
|----------------|----------------------|------------|----|
| `accesso-account` | Registrazione, autenticazione con ruoli (email/password e Google), gestione profilo e consensi privacy (GDPR). | US-01, US-02, US-03, US-04 | RF2, RF3 |
| `pianificazione-navigazione` | Calcolo percorsi, confronto sulla sicurezza, guida in tempo reale, ricalcolo e avvisi lungo il tragitto. | US-05, US-06, US-07, US-08, US-09 | RF1, RF6, RF7 |
| `segnalazioni-moderazione` | Consultazione, pubblicazione, valutazione utilità, contestazione e moderazione/rimozione segnalazioni. | US-10, US-11, US-12, US-13, US-14 & US-15 | RF4, RF10, RF11, RF12 |
| `tandem` | Creazione, ricerca, consultazione, adesione e abbandono dei gruppi Tandem per il rientro. | US-16, US-17 & US-20, US-18 & US-19 | RF5 |
| `analisi-comune` | Dashboard e mappe aggregate/anonime per l'operatore comunale con filtri per tipologia e periodo. | US-21 & US-22 | RF9 |
| `nogozone` | Creazione, visualizzazione ed eliminazione delle aree personali da evitare nel calcolo dei percorsi. | US-23 | RF8 |

## Indice del Product Backlog

| ID | User Story | Epica | RF | UC | Prio (Importanza, 1–10) | SP (Difficoltà, 1–10) | Dipende da | Sprint | Issue | Stato |
|----|------------|-------|----|----|------|----|------------|--------|-------|-------|
| US-01 | Registrazione utente tramite email/password o Google | `accesso-account` | RF3 | UC1 | 4 | 2 | – | – | – | Da raffinare |
| US-02 | Autenticazione e login con ruoli | `accesso-account` | RF2 | UC2 | 6 | 2 | US-01 | – | – | Da raffinare |
| US-03 | Gestione del profilo | `accesso-account` | RF3 | UC3 | 4 | 4 | US-02 | – | – | Da raffinare |
| US-04 | Gestione della privacy e autorizzazione dati | `accesso-account` | RF3 | UC4 | 4 | 8 | US-02 | – | – | Da raffinare |
| US-05 | Pianificazione del tragitto | `pianificazione-navigazione` | RF1 | UC5 | 10 | 10 | – | – | – | Da raffinare |
| US-06 | Valutazione della sicurezza e confronto percorsi | `pianificazione-navigazione` | RF1, RF7 | UC6 | 10 | 10 | US-05 | – | – | Da raffinare |
| US-07 | Avvio e guida della navigazione | `pianificazione-navigazione` | RF1, RF6 | UC7 | 8 | 6 | US-05 | – | – | Da raffinare |
| US-08 | Ricalcolo del percorso durante la camminata | `pianificazione-navigazione` | RF6 | UC8 | 6 | 10 | US-07 | – | – | Da raffinare |
| US-09 | Avvisi e notifiche di segnalazioni in tempo reale | `pianificazione-navigazione` | RF6, RF11 | UC9 | 6 | 4 | US-07, US-11 | – | – | Da raffinare |
| US-10 | Mappa e consultazione segnalazioni | `segnalazioni-moderazione` | RF11 | UC10 | 6 | 2 | – | – | – | Da raffinare |
| US-11 | Inserimento segnalazione | `segnalazioni-moderazione` | RF12 | UC11 | 6 | 2 | US-02 | – | – | Da raffinare |
| US-12 | Valutazione utilità segnalazioni (feed / anti-spam) | `segnalazioni-moderazione` | RF4 | UC12 | 6 | 2 | US-02, US-11 | – | – | Da raffinare |
| US-13 | Contestazione di un contenuto inappropriato | `segnalazioni-moderazione` | RF10 | UC13 | 4 | 2 | US-02, US-11 | – | – | Da raffinare |
| US-14 & US-15 | Moderazione e rimozione segnalazioni (operatore) | `segnalazioni-moderazione` | RF10 | UC14, UC15 | 4 | 2 | US-02, US-11 | – | – | Da raffinare |
| US-16 | Creazione di un gruppo Tandem | `tandem` | RF5 | UC16 | 6 | 6 | US-02 | – | – | Da raffinare |
| US-17 & US-20 | Ricerca e consultazione dei Tandem | `tandem` | RF5 | UC17, UC20 | 6 | 6 | US-16 | – | – | Da raffinare |
| US-18 & US-19 | Adesione e abbandono Tandem | `tandem` | RF5 | UC18, UC19 | 6 | 6 | US-16 | – | – | Da raffinare |
| US-21 & US-22 | Analisi aggregata e filtraggio per il Comune | `analisi-comune` | RF9 | UC21, UC22 | 6 | 6 | US-02, US-11 | – | – | Da raffinare |
| US-23 | Creazione e gestione NoGoZone personali | `nogozone` | RF8 | UC23 | 8 | 6 | US-02 | – | – | Da raffinare |

---

## Schede delle User Story (dal D1)
Ogni User Story contiene gli Acceptance Criteria (`AC-USxx-yy`) del D1 da tradurre in scenari HTTP/UI nei file `specs/<epica>/<us-id>-<slug>/spec.md` prima dell'implementazione.

### Epica: `accesso-account`

- **US-01 — Registrazione utente tramite email/password o Google** (`RF3`, `UC1`)
  - *Storia:* Come nuovo utente (cittadino), voglio creare un account tramite email/password o tramite il mio account Google in modo da poter accedere alle funzionalità riservate della piattaforma (es. Tandem, NoGoZone, segnalazioni).
  - *AC D1:* `AC-US01-01` … `AC-US01-07` (registrazione con verifica email/link temporaneo, registrazione rapida Google, controllo duplicati email/nickname, validazione password e formato).

- **US-02 — Autenticazione e login con ruoli** (`RF2`, `UC2`)
  - *Storia:* Come utente registrato (cittadino o operatore comunale), voglio autenticarmi con email/password o tramite Google in modo da poter accedere alle funzionalità specifiche associate al mio ruolo.
  - *AC D1:* `AC-US02-01` … `AC-US02-08` (login email/password, blocco account non verificati, messaggio errore generico, login Google, separazione ruoli cittadino/operatore, logout, rate limiting).

- **US-03 — Gestione del profilo** (`RF3`, `UC3`)
  - *Storia:* Come utente registrato, voglio consultare e modificare i dati del mio profilo in modo che i miei dati personali rimangano aggiornati.
  - *AC D1:* `AC-US03-01` … `AC-US03-06` (lettura dati profilo, modifica campi consentiti, controllo unicità email, validazione input e gestione errori salvataggio).

- **US-04 — Gestione della privacy e autorizzazione dati** (`RF3`, `UC4`)
  - *Storia:* Come utente (cittadino), voglio concedere o revocare le autorizzazioni relative all'uso della mia posizione GPS e dei miei dati in modo da controllare la mia privacy in conformità al GDPR.
  - *AC D1:* `AC-US04-01` … `AC-US04-06` (lettura consensi, concessione/revoca consenso posizione e dati anonimi, limitazione funzionalità GPS se revocato o negato dal dispositivo).

### Epica: `pianificazione-navigazione`

- **US-05 — Pianificazione del tragitto** (`RF1`, `UC5`)
  - *Storia:* Come utente, voglio inserire o rilevare una destinazione e un punto di partenza (GPS o manuale) in modo che il sistema possa calcolare e restituirmi i percorsi disponibili.
  - *AC D1:* `AC-US05-01` … `AC-US05-07` (calcolo percorsi da GPS o partenza manuale, esclusione NoGoZone personali, gestione input non validi, nessun percorso o servizio non disponibile).

- **US-06 — Valutazione della sicurezza e confronto percorsi** (`RF1`, `RF7`, `UC6`)
  - *Storia:* Come utente, voglio confrontare il percorso più rapido con percorsi alternativi basati sul punteggio di sicurezza (illuminazione, attività aperte, afflusso, segnalazioni) in modo da poter scegliere un tragitto sicuro accettando un eventuale tempo aggiuntivo.
  - *AC D1:* `AC-US06-01` … `AC-US06-06` (visualizzazione tempo stimato, tempo extra e punteggio sicurezza; filtro alternative oltre soglia tempo extra; avviso dati non aggiornati > 30 gg).

- **US-07 — Avvio e guida della navigazione** (`RF1`, `RF6`, `UC7`)
  - *Storia:* Come utente, voglio avviare la navigazione in tempo reale dell'itinerario scelto in modo da poter seguire le indicazioni sulla mappa fino alla destinazione.
  - *AC D1:* `AC-US07-01` … `AC-US07-07` (riepilogo itinerario, tracking GPS in tempo reale, cambio alternativa prima della partenza, fallback su perdita segnale GPS).

- **US-08 — Ricalcolo del percorso durante la camminata** (`RF6`, `UC8`)
  - *Storia:* Come utente in navigazione, voglio ricevere una proposta di ricalcolo (o richiederla manualmente) se mi allontano dall'itinerario in modo da poter raggiungere la mia destinazione senza perdermi.
  - *AC D1:* `AC-US08-01` … `AC-US08-06` (rilevamento deviazione e proposta ricalcolo, accettazione/rifiuto senza sovrascrittura, ricalcolo manuale).

- **US-09 — Avvisi e notifiche di segnalazioni in tempo reale** (`RF6`, `RF11`, `UC9`)
  - *Storia:* Come utente in navigazione, voglio ricevere avvisi immediati su nuove segnalazioni comparse lungo il tratto che devo ancora percorrere in modo da poter evitare imprevisti o pericoli improvvisi.
  - *AC D1:* `AC-US09-01` … `AC-US09-06` (notifica su nuove segnalazioni solo nel tratto rimanente, raggruppamento ordinato, consultazione dettaglio ed esclusione segnalazioni rimosse).

### Epica: `segnalazioni-moderazione`

- **US-10 — Mappa e consultazione segnalazioni** (`RF11`, `UC10`)
  - *Storia:* Come utente, voglio consultare le segnalazioni presenti in una determinata area o lungo un itinerario in modo da poter prendere visione dei problemi/criticità segnalati da altri cittadini.
  - *AC D1:* `AC-US10-01` … `AC-US10-05` (lista e mappa segnalazioni attive per area o percorso, dettaglio segnalazione, esclusione segnalazioni rimosse).

- **US-11 — Inserimento segnalazione** (`RF12`, `UC11`)
  - *Storia:* Come utente, voglio pubblicare una segnalazione posizionandola sulla mappa e aggiungendo i dettagli in modo che gli altri cittadini siano informati di un problema presente sul territorio.
  - *AC D1:* `AC-US11-01` … `AC-US11-05` (creazione con posizione GPS o da mappa, categoria e descrizione, validazione campi obbligatori, visibilità entro RNF3).

- **US-12 — Valutazione utilità segnalazioni (feed / anti-spam)** (`RF4`, `UC12`)
  - *Storia:* Come utente, voglio esprimere un giudizio sull'utilità di una segnalazione altrui in modo che il sistema possa evidenziare i contenuti attendibili ed evidenziare/isolare lo spam.
  - *AC D1:* `AC-US12-01` … `AC-US12-04` (voto utilità, modifica voto esistente, blocco su segnalazione rimossa).

- **US-13 — Contestazione di un contenuto inappropriato** (`RF10`, `UC13`)
  - *Storia:* Come utente, voglio contestare una segnalazione ritenuta errata, abusiva o inappropriata in modo che venga inviata alla moderazione per la verifica.
  - *AC D1:* `AC-US13-01` … `AC-US13-05` (invio contestazione con motivazione obbligatoria verso coda operatori, blocco su contenuto già rimosso).

- **US-14 & US-15 — Moderazione e rimozione segnalazioni (operatore)** (`RF10`, `UC14`, `UC15`)
  - *Storia:* Come operatore comunale, voglio esaminare le segnalazioni verificate/contestate e rimuovere quelle abusive o non valide in modo che i dati usati per il calcolo dei percorsi e le analisi rimangano puliti e veritieri.
  - *AC D1:* `AC-US14-01` … `AC-US14-09` (coda segnalazioni contestate, approvazione/mantenimento, rimozione con conferma ed esclusione immediata da mappa, percorsi e statistiche).

### Epica: `tandem`

- **US-16 — Creazione di un gruppo Tandem** (`RF5`, `UC16`)
  - *Storia:* Come utente registrato, voglio creare un gruppo Tandem specificando punto di partenza, destinazione e orario in modo che altri utenti possano trovarlo e organizzare il rientro a casa insieme.
  - *AC D1:* `AC-US16-01` … `AC-US16-05` (inserimento partenza, destinazione e orario, validazione campi obbligatori, pubblicazione per la ricerca).

- **US-17 & US-20 — Ricerca e consultazione dei Tandem** (`RF5`, `UC17`, `UC20`)
  - *Storia:* Come utente registrato, voglio cercare e consultare i gruppi Tandem compatibili con la mia rotta e il mio orario in modo da poter valutare con chi percorrere il tragitto di rientro.
  - *AC D1:* `AC-US17-01` … `AC-US17-08` (ricerca per tragitto e orario, dettaglio gruppo con numero partecipanti, elenco "I miei Tandem").

- **US-18 & US-19 — Adesione e abbandono Tandem** (`RF5`, `UC18`, `UC19`)
  - *Storia:* Come utente registrato, voglio unirmi a un Tandem compatibile o lasciarlo in qualsiasi momento in modo da potermi coordinare con il gruppo o modificare i miei piani.
  - *AC D1:* `AC-US18-01` … `AC-US18-11` (ingresso nel gruppo con controllo disponibilità/duplicati, uscita con conferma e aggiornamento conteggio membri).

### Epica: `analisi-comune`

- **US-21 & US-22 — Analisi aggregata e filtraggio per il Comune** (`RF9`, `UC21`, `UC22`)
  - *Storia:* Come operatore comunale, voglio consultare mappe e dashboard di dati aggregati e anonimi sulle segnalazioni e sulle criticità ricorrenti, filtrando per tipologia e arco temporale, in modo da poter pianificare interventi e investimenti mirati.
  - *AC D1:* `AC-US21-01` … `AC-US21-08` (panoramica territoriale e mappa criticità anonimizzata per GDPR, filtri per categoria e periodo, oscuramento sotto soglia anonimato).

### Epica: `nogozone`

- **US-23 — Creazione e gestione NoGoZone personali** (`RF8`, `UC23`)
  - *Storia:* Come utente registrato, voglio definire e salvare sulla mappa delle "NoGoZone" personali in modo che il navigatore eviti sempre di farmi attraversare tali aree durante il calcolo degli itinerari.
  - *AC D1:* `AC-US23-01` … `AC-US23-08` (visualizzazione NoGoZone su mappa, creazione poligono con validazione confini, eliminazione e applicazione automatica al routing personale).
