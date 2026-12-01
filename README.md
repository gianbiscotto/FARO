# FARO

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

## Guida all'Installazione Locale

### Prerequisiti
- Node.js (v20 o superiore) e npm
- PostgreSQL 16+ installato localmente oppure Docker Desktop

### 1. Avvio Database Locale con Docker Compose (Opzione Consigliata)
```bash
# Avvio di PostgreSQL con volumi persistenti per sviluppo e test
docker compose up -d
```
Oppure creare i database localmente tramite CLI PostgreSQL:
```sql
CREATE DATABASE faro_dev;
CREATE DATABASE faro_test;
CREATE USER faro_user WITH ENCRYPTED PASSWORD 'faro_password';
GRANT ALL PRIVILEGES ON DATABASE faro_dev TO faro_user;
GRANT ALL PRIVILEGES ON DATABASE faro_test TO faro_user;
```

### 2. Configurazione Variabili d'Ambiente
Copiare il file `.env.example` in `.env` per l'ambiente di sviluppo:
```bash
cp .env.example .env
```
Per i test automatici, configurare `.env.test`:
```bash
cp .env.test.example .env.test
```

### 3. Migrazioni dello Schema Database
Eseguire le migrazioni DDL versionate sul database di sviluppo:
```bash
npm run db:migrate
```
Per verificare lo stato delle migrazioni applicate:
```bash
npm run db:migrate:status
```

### 4. Seed Iniziale Dati di Sviluppo
Inserire i dati di base (incluso l'account operatore comunale per i test manuali):
```bash
npm run db:seed
```

### 5. Avvio Applicativo
```bash
# Modalità sviluppo con hot reload
npm run dev

# Modalità produzione
npm start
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
   npm run db:provision:operator
   ```
