# Requisiti — Faro (estratto dal D1 V1.2)

## Progetto
Faro è un'app web di navigazione pedonale per il Comune di Trento. Oltre al tempo di percorrenza valuta il contesto urbano (illuminazione, afflusso di persone, traffico, attività aperte, segnalazioni) e propone percorsi alternativi più sicuri. Include segnalazioni degli utenti, NoGoZone personali, gruppi Tandem per il rientro e analisi aggregate e anonime per il Comune.

## Attori
- **Utente non registrato**: senza autenticarsi può pianificare e confrontare i percorsi, avviare e seguire la navigazione e consultare le segnalazioni (RF1, RF6, RF11). Può inoltre registrarsi e accedere.
- **Utente registrato (cittadino)**: oltre a quanto sopra, pubblica segnalazioni, le valuta e le contesta, crea e gestisce NoGoZone, usa i Tandem, gestisce profilo e privacy.
- **Operatore comunale**: modera le segnalazioni e consulta le analisi aggregate e anonime.
- **Servizi esterni**: autenticazione Google (SSO) e API dati territoriali / mappe.

> Convenzione: "Utente" indica sia l'utente registrato sia quello non registrato. Le funzioni non elencate come pubbliche sono riservate agli utenti autenticati (RF2).

## Requisiti funzionali
- **RF1 Navigazione**: calcola e fornisce a tutti gli utenti, anche non registrati, più percorsi verso una destinazione, basandosi su dati statici sulla rete stradale e sul contesto urbano, dati dinamici provenienti dalle segnalazioni e, per gli utenti registrati, NoGoZone personali.
- **RF2 Accesso al sistema**: cittadini e operatori si autenticano con email e password o account esterno (Google); ogni persona usa solo le funzioni del proprio ruolo. Il Google SSO è riservato ai cittadini: gli operatori accedono solo con email e password; i loro account sono predisposti dall'amministrazione con password temporanea, da sostituire al primo accesso. Pianificazione e confronto dei percorsi, navigazione e consultazione delle segnalazioni sono disponibili anche senza autenticazione; le altre funzioni sono riservate agli utenti autenticati. Se l'identità non è verificata l'accesso alle aree riservate è negato.
- **RF3 Registrazione e gestione del profilo utente**: creazione account con email e nickname univoci (il nickname è l'identificativo pubblico, mostrato ad esempio nei Tandem e nel profilo) e verifica dell'email; consultazione e aggiornamento dei dati (nickname, lingua, email con conferma sulla nuova casella per gli account con password); concessione e revoca dell'uso di posizione e dati (consensi non concessi per impostazione predefinita, ogni modifica registrata); eliminazione dell'account riservata ai cittadini.
- **RF4 Valutazione segnalazioni**: gli utenti valutano l'utilità delle segnalazioni altrui per distinguere quelle utili dallo spam.
- **RF5 Gruppi Tandem per il rientro**: gli utenti registrati creano un Tandem (partenza, destinazione, orario), cercano gruppi compatibili, entrano o escono; i membri vedono tragitto, orario e numero di partecipanti. Riservati agli utenti registrati.
- **RF6 Guida durante il cammino**: tutti gli utenti, anche non registrati, avviano la navigazione con posizione in tempo reale rispetto al tragitto; se l'utente esce dal percorso il sistema offre il ricalcolo; avviso su nuove segnalazioni nel tratto ancora da percorrere.
- **RF7 Valutazione del contesto lungo le strade**: punteggio per ogni tratto (illuminazione, afflusso di persone e traffico, attività aperte, segnalazioni in corso) che guida la scelta dell'alternativa; l'alternativa è proposta solo se il tempo aggiuntivo resta entro un limite accettabile; l'utente vede sempre il tempo in più.
- **RF8 NoGoZone**: gli utenti registrati creano, visualizzano ed eliminano NoGoZone personali, che l'algoritmo evita nella pianificazione dei percorsi per quell'utente.
- **RF9 Analisi aggregata per il Comune**: gli operatori consultano dati aggregati e anonimi sulle zone con problemi ricorrenti, filtrabili per tipo e periodo; nessuna identificazione degli utenti né ricostruzione dei loro spostamenti.
- **RF10 Moderazione delle segnalazioni**: gli operatori esaminano ed eliminano le segnalazioni errate o abusive; gli utenti possono contestare come inappropriata una segnalazione altrui; una segnalazione rimossa non influenza più percorsi né analisi aggregate.
- **RF11 Consultazione delle segnalazioni**: tutti gli utenti, anche non registrati, consultano le segnalazioni attive in una zona o lungo un percorso (tipo di problema, descrizione, posizione); le segnalazioni rimosse dalla moderazione non sono mostrate.
- **RF12 Pubblicazione delle segnalazioni**: gli utenti registrati pubblicano una segnalazione indicando posizione, tipo di problema e descrizione; la segnalazione diventa disponibile agli altri utenti ed entra nella valutazione dei percorsi.

## Requisiti non funzionali
- **RNF1 Prestazioni del sistema**: dopo l'invio di una segnalazione, la valutazione di sicurezza dei percorsi interessati è aggiornata entro 1 s, con 15.000 segnalazioni memorizzate (stima di un anno d'uso: ~6.000 utenti, il 10% invia 2 segnalazioni al mese).
- **RNF2 Tempi di risposta**: con fino a 100 utenti attivi, per almeno il 95% delle richieste i percorsi arrivano entro 3 s e le segnalazioni entro 2 s. Nel picco serale (fino a 300 utenti) le stesse soglie valgono per almeno il 90% delle richieste.
- **RNF3 Aggiornamento dei dati**: con connessione disponibile, una segnalazione è visibile agli altri utenti e al Comune entro 10 s dalla pubblicazione.
- **RNF4 Fluidità di navigazione**: struttura coerente tra le schermate, minimo numero di passaggi; durante gli spostamenti percorso, posizione e nuove segnalazioni sono comprensibili a colpo d'occhio e senza distrarre. Criteri misurabili in RNF9–RNF12.
- **RNF5 Privacy e protezione dei dati**: conformità al GDPR, raccolta dei soli dati necessari, trattamento nei limiti delle autorizzazioni dell'utente; analisi per il Comune solo su dati aggregati e anonimi, senza poter identificare chi ha segnalato né ricostruirne gli spostamenti. Con l'eliminazione dell'account i dati personali sono resi anonimi e le NoGoZone eliminate; lo storico dei consensi privacy è conservato per 24 mesi in forma dissociata, con IP non in chiaro.
- **RNF6 Lingua e localizzazione**: italiano, inglese e tedesco, tutti i contenuti tradotti (testi, errori, notifiche, descrizioni per tecnologie assistive) e rivisti da almeno un madrelingua; cambio lingua da ogni schermata e scelta ricordata; date e numeri localizzati; traduzioni lunghe senza testi tagliati o sovrapposti; fallback in italiano.
- **RNF7 Affidabilità dei percorsi**: i percorsi si basano su dati aggiornati e coerenti; una zona senza aggiornamenti da più di 30 giorni è indicata come "dati non aggiornati" e mai presentata come verificata.
- **RNF8 Compatibilità e dispositivi**: nessuna installazione; ultime due versioni stabili di Chrome, Firefox, Safari ed Edge su smartphone, tablet e computer; tutte le funzioni raggiungibili da 360 px di larghezza senza scroll orizzontale.
- **RNF9 Accessibilità**: WCAG 2.1 livello AA (contrasto 4,5:1, 3:1 per testi grandi e icone; uso con sola tastiera e screen reader; nessuna informazione solo a colore; aree di tocco almeno 44×44 px); modalità con contrasto massimo, testo ingrandito e senza animazioni disponibile in ogni momento.
- **RNF10 Usabilità**: in un test con 5 persone, almeno 4 inviano una segnalazione in al massimo 3 tocchi dalla schermata principale e ottengono i percorsi verso una destinazione, senza aiuto; funzioni principali raggiungibili con un solo passaggio.
- **RNF11 Prestazioni percepite**: su telefono di fascia media con 4G, contenuto principale entro 2,5 s, risposta al tocco entro 200 ms, stabilità del layout non superiore a 0,1, primo caricamento sotto 2 MB (escluse le tessere della mappa).
- **RNF12 Feedback e gestione degli errori**: l'utente conosce sempre l'esito di un'operazione; indicazione di operazione in corso oltre 1 s; errori in linguaggio semplice, nella lingua dell'utente, con azione da compiere e possibilità di riprovare; senza connessione l'utente è avvisato e i dati inseriti non vanno persi.
- **RNF13 Sicurezza e controllo degli accessi**: dati e funzioni del Comune accessibili solo a personale autorizzato, anche aggirando le schermate; comunicazioni e credenziali protette (password di almeno 8 caratteri con maiuscole, minuscole, numeri e simboli, conservate in forma protetta); tentativi ripetuti di accesso, registrazione e cambio email limitati senza blocco permanente dell'account; sessione di 24 ore (30 minuti per il cambio della password temporanea di un operatore), invalidata al logout; il contenuto inserito dagli utenti non deve alterare funzionamento o aspetto del servizio per gli altri.

## Use Case
| ID | Use Case | Attore principale | RF |
|----|----------|-------------------|----|
| UC1 | Registrarsi all'applicazione | Utente non registrato | RF3 |
| UC2 | Accedere all'applicazione | Utente registrato, Operatore | RF2 |
| UC3 | Consultare e modificare il proprio profilo | Utente registrato | RF3 |
| UC4 | Gestire le autorizzazioni relative ai propri dati | Utente registrato | RF3 |
| UC5 | Pianificare un tragitto | Utente (anche non registrato) | RF1 |
| UC6 | Confrontare percorsi in base alla sicurezza | Utente (anche non registrato) | RF1, RF7 |
| UC7 | Avviare e seguire un itinerario | Utente (anche non registrato) | RF1, RF6 |
| UC8 | Modificare il percorso durante la navigazione | Utente (anche non registrato) | RF6 |
| UC9 | Ricevere informazioni sui problemi lungo il tragitto | Utente (anche non registrato) | RF6, RF11 |
| UC10 | Consultare le segnalazioni presenti sul territorio | Utente (anche non registrato) | RF11 |
| UC11 | Pubblicare una segnalazione | Utente registrato | RF12 |
| UC12 | Valutare l'utilità di una segnalazione | Utente registrato | RF4 |
| UC13 | Segnalare un contenuto inappropriato | Utente registrato | RF10 |
| UC14 | Verificare una segnalazione contestata | Operatore | RF10 |
| UC15 | Rimuovere una segnalazione | Operatore | RF10 |
| UC16 | Organizzare un rientro in gruppo | Utente registrato | RF5 |
| UC17 | Trovare un gruppo compatibile con il proprio tragitto | Utente registrato | RF5 |
| UC18 | Unirsi a un Tandem | Utente registrato | RF5 |
| UC19 | Abbandonare un Tandem | Utente registrato | RF5 |
| UC20 | Consultare un Tandem | Utente registrato | RF5 |
| UC21 | Analizzare la distribuzione dei problemi sul territorio | Operatore | RF9 |
| UC22 | Esaminare i problemi per tipologia e periodo | Operatore | RF9 |
| UC23 | Creare e gestire le NoGoZone personali | Utente registrato | RF8 |
