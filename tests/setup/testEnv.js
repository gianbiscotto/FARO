const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

/**
 * Carica .env.test e verifica che i test non possano toccare il database
 * di sviluppo: il nome del database deve finire con "_test".
 */
function loadTestEnv() {
  const envPath = path.join(__dirname, '..', '..', '.env.test');
  if (!fs.existsSync(envPath)) {
    throw new Error(
      'File .env.test mancante. Crealo con: cp .env.test.example .env.test ' +
      '(e crea il database faro_test).'
    );
  }
  dotenv.config({ path: envPath, override: true, quiet: true });
  process.env.NODE_ENV = 'test';

  const url = process.env.DATABASE_URL || '';
  const dbName = url.split('?')[0].split('/').pop();
  if (!dbName.endsWith('_test')) {
    throw new Error(
      `Test bloccati: il database "${dbName}" non finisce con _test. ` +
      'I test svuotano le tabelle, quindi usano solo un database dedicato.'
    );
  }
}

module.exports = { loadTestEnv };
