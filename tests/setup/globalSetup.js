const { Pool } = require('pg');
const { loadTestEnv } = require('./testEnv');

// Eseguito una sola volta prima di tutti i test: applica le migrazioni
module.exports = async () => {
  loadTestEnv();
  const { runMigrations } = require('../../src/db/migrate');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await runMigrations(pool);
  } finally {
    await pool.end();
  }
};
