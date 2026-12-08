const { Pool } = require('pg');
const env = require('./env');

const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: env.DB_POOL_MAX,
});

pool.on('error', (err) => {
  console.error('Errore imprevisto nel client del pool PostgreSQL:', err);
});

module.exports = pool;
