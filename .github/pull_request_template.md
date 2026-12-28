<!-- Titolo della PR: "US-NN – <titolo della User Story>" (in italiano). Base della PR: develop. Solo il rilascio di fine sprint va da develop verso main. Per una PR che non è una User Story (CI, documenti, fix), le sezioni non pertinenti si segnano N/A con il motivo. -->

Closes #

Cosa cambia
AC ↔ verifica
<!-- Una riga per ogni AC della US: il test che lo verifica, oppure la verifica manuale documentata nel plan.md -->
AC	Verifica (test automatico o verifica manuale)
AC-USNN-01	tests/...test.js
Come provarla
<!-- Comandi e passi per provarla in locale; segnala se servono nuove migrazioni (npm run db:migrate) o nuove variabili d'ambiente -->
Definition of Done (D2)
Codice e test
[ ] Il codice è nel ramo feature/us-NN-slug e la PR punta a develop
[ ] Ogni criterio di accettazione AC-USNN-YY ha un test automatico, oppure una verifica manuale documentata nel plan.md e riportata nella tabella qui sopra
[ ] I test unit e di integrazione passano in CI (check "Node.js CI" verde)
[ ] I commit seguono il formato tipo: descrizione (#n) con il numero della Issue
Artefatti
[ ] spec.md e plan.md della US sono presenti; le differenze tra piano ed esecuzione sono annotate nel plan.md
[ ] docs/oas3.yaml descrive ogni endpoint nuovo o modificato
[ ] docs/backlog.md è aggiornato con lo stato della US
[ ] La traceability RF → US → AC → test è aggiornata
[ ] Eventuali modifiche ai requisiti dopo la baseline sono registrate come CH-xx (D1, sezione 8)
Requisiti non funzionali pertinenti
[ ] RNF6: testi nuovi tradotti in italiano, inglese e tedesco
[ ] RNF8: funziona da 360 px di larghezza senza scroll orizzontale
[ ] RNF9: utilizzabile con la sola tastiera (Tab, Invio, Esc, focus visibile), contrasto e aree di tocco da 44 px
[ ] RNF12: l'utente vede l'esito di ogni operazione, con errori chiari e possibilità di riprovare
[ ] RNF13: dati e funzioni protetti per ruolo, input validati
[ ] Nessuna credenziale nel repository: i valori reali stanno solo in .env, .env.example riporta solo i nomi
Review
[ ] La PR è approvata da un altro membro del team prima del merge
<!-- A fine sprint, nella PR di rilascio develop → main: diagrammi di componenti e classi aggiornati in docs/diagrams/ e retrospettiva scritta -->
