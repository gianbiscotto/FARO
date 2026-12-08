<p align="center">
  <img src="docs/images/logo.png" alt="Logo di Faro" width="140">
</p>

# 🔦 FARO - Navigazione Pedonale Sicura a Trento

> **Progetto per il corso di Ingegneria del Software**  
> *Dipartimento di Ingegneria e Scienza dell'Informazione (DISI) — Università degli Studi di Trento*

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-green.svg)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5-lightgrey.svg)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%2B-blue.svg)](https://www.postgresql.org/)
[![Tests: Jest](https://img.shields.io/badge/Tests-Jest%20%2B%20Supertest-brightgreen.svg)](https://jestjs.io/)
[![OpenAPI: 3.0](https://img.shields.io/badge/OpenAPI-3.0-brightgreen.svg)](docs/oas3.yaml)

---

Applicazione di navigazione pedonale progettata per migliorare la sicurezza degli spostamenti urbani a Trento. 
A differenza dei navigatori tradizionali, Faro considera fattori come illuminazione, presenza di persone e attività commerciali aperte per suggerire percorsi più sicuri. 
Gli utenti possono effettuare segnalazioni in tempo reale, impostare No-Go Zone personali e organizzare gruppi per tornare a casa insieme tramite la funzionalità Tandem. 
Il progetto mira inoltre a raccogliere dati aggregati sulla sicurezza urbana, fornendo informazioni utili alle amministrazioni per individuare criticità e pianificare interventi mirati.

## Stack Tecnologico

- **Runtime**: Node.js (v20+ LTS)
- **Backend**: Express 5
- **Database**: PostgreSQL 16+ (sviluppo locale via installazione nativa o Docker Compose; ambiente di produzione su **Neon PostgreSQL**)
- **Driver Database**: `pg` (node-postgres con Connection Pooling, senza ORM)
- **Frontend**: HTML, Vue.js
- **Testing**: Jest, Supertest (approccio TDD Red-Green-Refactor)

## Architettura Dati e Connessione

L'accesso ai dati segue rigorosamente il **Repository Pattern** con query SQL esplicite e parametrizzate (`$1`, `$2`, ...):
- Nessun ORM (Prisma, Sequelize, TypeORM non ammessi).
- Connessione gestita tramite `pg.Pool` con supporto unificato a `DATABASE_URL` per database locale e remoto.
- Supporto TLS/SSL per connessioni sicure verso Neon PostgreSQL.
- Transazioni atomiche (`BEGIN` / `COMMIT` / `ROLLBACK`) su singola connessione riservata dal pool.
- Mapping uniforme degli errori SQLSTATE di PostgreSQL (`23505` unique, `23503` foreign key, `23502` not null, `23514` check).

## Ambienti Supportati

1. **Development**: PostgreSQL locale (porta 5432) o tramite Docker Compose. Configurazione tramite `.env`.
2. **Test**: Database PostgreSQL dedicato e isolato (`faro_test`). Configurazione tramite `.env.test`.
3. **Production**: Neon PostgreSQL serverless con SSL attivo (`sslmode=require`). Configurazione tramite variabili d'ambiente fornite dal cloud provider.

### 2. Configurazione Variabili d'Ambiente
Copiare il file `.env.example` in `.env` per l'ambiente di sviluppo:
```bash
cp .env.example .env
```
Per i test automatici, configurare `.env.test`:
```bash
cp .env.test.example .env.test
```

### 4. Seed Iniziale Dati di Sviluppo
Inserire i dati di base (incluso l'account operatore comunale per i test manuali):
```bash
npm run db:seed
```

## Guida all'Esecuzione dei Test (TDD)

Tutti i test di integrazione vengono eseguiti contro un'istanza reale di PostgreSQL (database isolato `faro_test`). Jest verifica all'avvio che `NODE_ENV=test` e che la stringa di connessione contenga `test`, bloccando l'esecuzione se vi è il rischio di collegarsi ad ambienti di produzione.

```bash
# Esecuzione completa di tutti i test (unitari + integrazione)
npm test

# Esecuzione esclusiva dei test unitari
npm run test:unit

# Esecuzione esclusiva dei test di integrazione
npm run test:integration

# Report di copertura del codice (coverage)
npm run test:coverage
```

## Guida al Deployment (Neon PostgreSQL)

1. Creare un progetto su [Neon](https://neon.tech) e recuperare la stringa di connessione con pool abilitato.
2. Configurare nel provider di hosting (Render, Railway, Fly.io, ecc.) le seguenti variabili d'ambiente:
   - `NODE_ENV=production`
   - `DATABASE_URL=postgresql://<user>:<password>@<neon-hostname>/<dbname>?sslmode=require`
   - `DB_POOL_MAX=10`
   - `JWT_SECRET=<segreto_robusto_64_byte>`
3. Eseguire le migrazioni in pipeline di release:
   ```bash
   npm run db:migrate
   ```
4. Eseguire il provisioning protetto degli operatori comunali tramite lo script di provisioning dedicato:
   ```bash
   npm run db:provision:operator -- --email <email> --nickname <nickname>
   ```
