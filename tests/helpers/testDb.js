const pool = require('../../src/config/db');
const { runMigrations } = require('../../src/db/migrate');
const { resetRateLimiters } = require('../../src/middlewares/rateLimiterMiddleware');

/**
 * Inizializza lo schema del database eseguendo le migrazioni DDL.
 */
async function setupTestDb() {
  await runMigrations(pool);
}

/**
 * Pulisce le tabelle create da US-01 prima o dopo i test e resetta i rate limiter.
 * Gestisce l'assenza temporanea delle tabelle (es. durante le prime fasi TDD).
 */
async function cleanDb() {
  resetRateLimiters();
  const { rows } = await pool.query('SELECT current_database() AS name');
  if (!rows[0].name.endsWith('_test')) {
    throw new Error(`cleanDb rifiutato: il database "${rows[0].name}" non è un database di test.`);
  }
  try {
    await pool.query(`
      DO $$
      BEGIN
        IF to_regclass('public.no_go_zones') IS NOT NULL THEN
          TRUNCATE TABLE no_go_zones CASCADE;
        END IF;
        IF to_regclass('public.reports') IS NOT NULL THEN
          TRUNCATE TABLE reports CASCADE;
        END IF;
        IF to_regclass('public.email_change_requests') IS NOT NULL THEN
          TRUNCATE TABLE email_change_requests CASCADE;
        END IF;
      END $$;
      TRUNCATE TABLE email_verification_tokens, auth_audit_logs, users CASCADE;
    `);
  } catch (err) {
    // 42P01 indica "relation does not exist" in PostgreSQL
    if (err.code !== '42P01') {
      throw err;
    }
  }
}

/**
 * Crea gli stub minimi di reports e no_go_zones per i test di cancellazione account (US-03).
 * Solo per ambiente di test (non migrazioni di produzione).
 */
async function setupTestStubs() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS reports (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      author_user_id UUID NULL
    );
    CREATE TABLE IF NOT EXISTS no_go_zones (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL
    );
  `);
}

/**
 * Chiude la connessione del pool al termine dei test.
 */
async function closeDb() {
  await pool.end();
}

/**
 * Helper per eseguire query direttamente dal contesto di test.
 */
async function query(text, params) {
  return pool.query(text, params);
}

module.exports = {
  pool,
  setupTestDb,
  setupTestStubs,
  cleanDb,
  closeDb,
  query,
};
