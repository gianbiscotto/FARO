const fs = require('fs');
const path = require('path');
const defaultPool = require('../config/db');

/**
 * Esegue tutte le migrazioni SQL presenti in src/db/migrations.
 * @param {import('pg').Pool} [poolInstance] Pool opzionale, default usa quello dell'app
 */
async function runMigrations(poolInstance = defaultPool) {
  const migrationsDir = path.join(__dirname, 'migrations');
  const files = fs.readdirSync(migrationsDir)
    .filter(file => file.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const filePath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(filePath, 'utf8');

    const client = await poolInstance.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('COMMIT');
      console.log(`Migrazione applicata con successo: ${file}`);
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`Errore durante l'esecuzione della migrazione ${file}:`, err);
      throw err;
    } finally {
      client.release();
    }
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => {
      console.log('Tutte le migrazioni sono state completate con successo.');
      return defaultPool.end();
    })
    .catch((err) => {
      console.error('Migrazioni fallite:', err);
      process.exit(1);
    });
}

module.exports = { runMigrations };
