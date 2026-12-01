# AGENTS.md

## Repository Overview & Status
- **Project**: Faro — Pedestrian navigation web app for Trento, calculating safer routes based on urban context (lighting, foot traffic, open businesses, active incident reports, personal NoGoZones, Tandem groups, and municipal analytics).
- **Current State**: Specification and requirements phase (Deliverable 1 / D1). No application code, build systems, or package manifests (`package.json`, `composer.json`) exist in the repository yet.
- **Language**: Documentation and domain specifications are maintained in Italian.

## Documentation Structure
- `docs/requirements.md`: Condensed source of truth for actors, requirements (RF1–RF12, RNF1–RNF13), use cases (UC1–UC23), and user stories (US01–US23).
- `docs/D1.md`: Full project deliverable detailing project problem/scope, functional and non-functional requirements, open clarifications (GAP/CLAR), and use case narratives.
- `docs/images/`: Sequence diagrams exported from draw.io in SVG format. Naming convention: `Sequence Diagram UC<NN>.drawio.svg` (zero-padded two-digit ID, e.g., `UC01`–`UC07`).

## Planned Stack
- **Backend**: Node.js, Express 5, PostgreSQL (local / Docker Compose in dev/test, Neon PostgreSQL in production, `pg` driver).
- **Frontend**: HTML, CSS, JavaScript, PHP.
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
