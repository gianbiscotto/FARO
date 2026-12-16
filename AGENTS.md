# AGENTS.md

## Repository Overview & Status
- **Project**: Faro — Pedestrian navigation web app for Trento, calculating safer routes based on urban context (lighting, foot traffic, open businesses, active incident reports, personal NoGoZones, Tandem groups, and municipal analytics).
- **Current State**: Specification and requirements phase (Deliverable 1 / D1). No application code, build systems, or package manifests (`package.json`, `composer.json`) exist in the repository yet.
- **Language**: Documentation and domain specifications are maintained in Italian.

## Documentation Structure
- `docs/requirements.md`: Condensed extract of the D1 for actors, requirements (RF1–RF12, RNF1–RNF13) and use cases (UC1–UC23). The full D1 (use case narratives, user stories, mockups) is maintained outside the repository.
- `docs/backlog.md`: Product backlog with epics, user stories (US-01–US-23, with hyphen), estimates, dependencies and sprint assignment.
- `docs/oas3.yaml`: OpenAPI 3 contract, updated before the code of each user story.
- `specs/<epic>/intent.md` and `specs/<epic>/us-XX-<name>/{spec,plan}.md`: Spec-Driven Development artifacts (Sprint 1: `autenticazione` US-01/US-02, `gestione_account` US-03/US-04). Specs and plans take precedence over the D1 where they differ.
- Workflow: one Issue and one `feature/us-XX` branch per user story, with PR and review; artifact updates (requirements, `oas3.yaml`) go in the same PR as the user story.

## Planned Stack
- **Backend**: Node.js, Express 5, PostgreSQL (local / Docker Compose in dev/test, Neon PostgreSQL in production, `pg` driver).
- **Frontend**: HTML, Vue.js.
- **Testing**: Jest, Supertest.
- *Note*: When scaffolding the project or adding code, initialize standard manifests (e.g., `package.json`) consistent with this stack.

## Core Domain & Role Constraints
- **Actors & Permissions**:
  - *Unregistered User*: Route planning/comparison, real-time walking navigation, and browsing active reports (RF1, RF6, RF11).
  - *Registered Citizen*: Report publishing/evaluating/flagging, personal NoGoZone management, Tandem walking groups, and profile/privacy settings.
  - *Municipal Operator*: Content moderation of contested reports and access to aggregate analytics.
- **Privacy & Anonymity (RNF5, RF9)**: Municipality data must strictly be aggregated and anonymized. Never expose individual user identities or reconstruct specific travel paths.
- **Route Scoring (RF1, RF7)**: Safe routes factor in street lighting, crowd/traffic flow, open businesses, and active reports. Alternative routes must display extra travel time and only be suggested if within acceptable time limits.
- **Performance Targets (RNF1, RNF2)**: Dynamic route safety recalculations must complete within 1s after an incident report; route calculations within 3s for 95% of requests under standard load.
## Regole di lavoro (implementazione)
- Metodologia TDD: test prima (RED), poi implementazione minima (GREEN), poi refactor. Non modificare mai un test per farlo passare, a meno che sia palesemente sbagliato rispetto alla spec: spiegare e attendere conferma.
- Una fase del `plan.md` alla volta. A fine fase: spuntare le checkbox, eseguire l'intera suite (le user story precedenti devono restare verdi) e fare `git commit` (`feat(auth): ...` / `test(auth): ...`). **Non eseguire mai `git push`**: lo faccio io manualmente. Poi fermarsi e attendere il via libera.
- Se `plan.md`, `spec.md` o il codice esistente sono incongruenti, o un requisito è ambiguo: fermarsi e chiedere, non scegliere in autonomia.
- Repository Pattern con `pg`: solo query parametrizzate, nessun ORM, nessuna nuova dipendenza senza conferma.
- Il codice va nella root del progetto, non in `specs/`. Variabili d'ambiente solo in `.env.example` con placeholder; mai committare `.env`.
- Output sintetico: non rileggere file già letti nella sessione, non stampare file interi, mostrare solo il riepilogo dei test (`npm test -- --silent`).