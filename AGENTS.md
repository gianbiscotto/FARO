# AGENTS.md

## Progetto e stato attuale
- **Progetto**: Faro — web app di navigazione pedonale sicura a Trento. Calcola percorsi più sicuri in base al contesto urbano (illuminazione, afflusso di persone, attività aperte, segnalazioni attive, NoGoZone personali, gruppi Tandem) e fornisce analisi aggregate al Comune.
- **Stato**: fase di sviluppo (Deliverable 2 / D2), Sprint 1. L'epica `autenticazione` (US-01 registrazione, US-02 accesso e ruoli) è implementata e integrata; nell'epica `gestione_account` la US-03 (profilo) è in review e la US-04 (consensi privacy) è da fare. Backend, frontend, migrazioni del database e test automatici esistono e girano in CI.
- **Lingua**: documentazione, specifiche, Issue e Pull Request in italiano; messaggi di commit in inglese.

## Dove trovare le cose
- `docs/requirements.md`: estratto del D1 con attori, requisiti (RF1–RF12, RNF1–RNF13) e Use Case (UC1–UC23). Il D1 completo (narrativa degli Use Case, User Story, mockup) è fuori dal repository.
- `docs/backlog.md`: product backlog con epiche, User Story (US-01–US-23, con il trattino), stime, dipendenze, sprint, Issue collegata e stato di completamento.
- `docs/oas3.yaml`: contratto OpenAPI 3, aggiornato prima del codice di ogni User Story.
- `specs/<epica>/intent.md` e `specs/<epica>/us-XX-<nome>/{spec,plan}.md`: artefatti dello Spec-Driven Development (Sprint 1: `autenticazione` US-01/US-02, `gestione_account` US-03/US-04). Dove divergono dal D1, valgono spec e plan.
- `docs/diagrams/`: diagrammi dei componenti e delle classi, aggiornati a fine sprint (D2).
- `.github/ISSUE_TEMPLATE/user-story.md`: template delle Issue delle User Story (AC, task, Definition of Ready).
- `.github/pull_request_template.md`: template delle PR con la tabella AC ↔ verifica e la Definition of Done del D2.
- `.github/workflows/node.js.yml`: pipeline CI/CD (lint, build del frontend e test su Node 22 e 24 con PostgreSQL; deploy su Render dopo un push su `main`).

## Stack
- **Backend**: Node.js (>= 20), Express 5, PostgreSQL 16 con il driver `pg` e il Repository Pattern (nessun ORM). PostgreSQL locale in sviluppo, database dedicato `faro_test` per i test, Neon PostgreSQL in produzione.
- **Frontend**: Vue 3 + Vite in `frontend/` (viste in `frontend/src/views/`, componenti in `frontend/src/components/`, chiamate alle API in `frontend/src/api/`, traduzioni IT/EN/DE in `frontend/src/i18n/`).
- **Test**: Jest e Supertest; test unitari in `tests/unit/`, test di integrazione su un PostgreSQL vero in `tests/integration/`.
- **Deploy**: Render (web service per il backend, static site per il frontend).

## Struttura del codice
- `src/app.js` (app Express, route sotto `/api/auth` e `/api/user`), `src/server.js` (avvio).
- `src/routes/`, `src/controllers/`, `src/services/`, `src/repositories/`, `src/middlewares/`, `src/validators/`, `src/dtos/`, `src/config/`.
- `src/db/migrations/NNN_<nome>.sql`, applicate in ordine da `src/db/migrate.js` (`npm run db:migrate`). Una User Story che cambia lo schema aggiunge una nuova migrazione numerata; le migrazioni esistenti non si modificano mai.
- `scripts/provisionOperator.js`: creazione da riga di comando degli operatori comunali (`npm run db:provision:operator`).

## Dominio e vincoli sui ruoli
- **Attori e permessi**:
  - *Utente non registrato*: pianificazione e confronto dei percorsi, navigazione in tempo reale, consultazione delle segnalazioni attive (RF1, RF6, RF11).
  - *Cittadino registrato*: pubblicazione, valutazione e contestazione delle segnalazioni, gestione delle NoGoZone personali, gruppi Tandem, impostazioni di profilo e privacy.
  - *Operatore comunale*: moderazione delle segnalazioni contestate e accesso alle analisi aggregate. Gli operatori si creano solo da riga di comando e non possono usare Google SSO.
- **Privacy e anonimato (RNF5, RF9)**: i dati per il Comune devono essere sempre aggregati e anonimi. Non esporre mai l'identità dei singoli utenti né ricostruirne gli spostamenti.
- **Punteggio dei percorsi (RF1, RF7)**: i percorsi sicuri considerano illuminazione, afflusso di persone, attività aperte e segnalazioni attive. I percorsi alternativi mostrano il tempo aggiuntivo e sono proposti solo entro limiti di tempo accettabili.
- **Prestazioni (RNF1, RNF2)**: il ricalcolo della sicurezza di un percorso dopo una segnalazione deve completarsi entro 1 s; il calcolo dei percorsi entro 3 s per il 95% delle richieste con carico standard.
- **Accessibilità e lingue (RNF9, RNF6)**: ogni funzione del frontend deve essere utilizzabile con la sola tastiera (Tab, Invio, Esc, focus visibile, focus mai perso quando elementi compaiono o scompaiono) e tradotta in italiano, inglese e tedesco.

## Flusso di lavoro (GitFlow e Spec-Driven Development)
- Branch: `develop` è la base di lavoro; `main` riceve solo il merge di `develop` a fine sprint (rilascio e deploy). Mai commit diretti su `develop` o `main`.
- Una User Story = una Issue (dal template, nella milestone dello sprint) + un branch `feature/us-NN-slug` creato da `develop` aggiornato + una PR verso `develop`. Una US che dipende da un'altra parte solo dopo il merge di quella su `develop`.
- Gate in ordine, un artefatto alla volta, ognuno con il suo commit dopo l'approvazione del team: `intent.md` (solo per la prima US dell'epica) → `spec.md` → `docs/oas3.yaml` → `plan.md` → codice.
- `spec.md` contiene sempre le sezioni del D2: User story, Criteri di accettazione (Given/When/Then), Architettura (impatto sul diagramma dei componenti), Classi (impatto sul diagramma delle classi), API endpoint, Schema DB con la differenza rispetto alle classi. Se una sezione non ha impatto, scriverlo esplicitamente.
- `plan.md` contiene sempre: task numerati con file e dipendenze, Decisioni, Test (`[UNIT]`, `[INT]`, `[E2E]` con l'AC tra parentesi), File modificati, Prompt usati. Ogni AC del frontend senza test automatico ha una verifica manuale documentata (azione, risultato atteso, AC).
- Chiusura documentale nella stessa PR della US: `docs/backlog.md` (stato e Issue), differenze tra piano ed esecuzione nel `plan.md`, `docs/oas3.yaml` allineato al codice.
- Modifiche ai requisiti dopo la baseline: registrarle come CH-xx (D1, sezione 8) con Issue o PR, mai con commit diretti.

## Commit e Pull Request
- Commit: Conventional Commits in inglese, `tipo: descrizione breve (#n)` dove `#n` è la Issue della US. Tipi: `feat`, `fix`, `test`, `docs`, `refactor`, `chore`, `ci`. Esempi: `test: US-04 acceptance tests (#9)`, `feat(privacy): consents endpoints (#9)`.
- Gli ID (RF, UC, US, AC) vanno citati in spec, plan e nomi dei test.
- PR: titolo `US-NN – <titolo>` in italiano, base `develop`, descrizione dal template con `Closes #n`, tabella AC ↔ verifica e checklist della Definition of Done.
- Merge solo con il check CI verde e dopo l'approvazione di un altro membro del team; poi eliminare il branch.

## Regole di lavoro (implementazione)
- Metodologia TDD: test prima (RED), poi implementazione minima (GREEN), poi refactor. Non modificare mai un test per farlo passare, a meno che sia palesemente sbagliato rispetto alla spec: spiegare e attendere conferma.
- Una fase del `plan.md` alla volta. A fine fase: spuntare le checkbox, eseguire l'intera suite (le user story precedenti devono restare verdi) e fare `git commit` nel formato `tipo: descrizione (#n)`. **Non eseguire mai `git push`**: lo faccio io manualmente. Poi fermarsi e attendere il via libera.
- Se `plan.md`, `spec.md` o il codice esistente sono incongruenti, o un requisito è ambiguo: fermarsi e chiedere, non scegliere in autonomia.
- Repository Pattern con `pg`: solo query parametrizzate, nessun ORM, nessuna nuova dipendenza senza conferma.
- Il codice va nella root del progetto, non in `specs/`. Variabili d'ambiente solo in `.env.example` con placeholder; mai committare `.env`.
- Output sintetico: non rileggere file già letti nella sessione, non stampare file interi, mostrare solo il riepilogo dei test (`npm test -- --silent`).
