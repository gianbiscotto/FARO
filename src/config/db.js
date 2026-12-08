const { Pool } = require('pg');

// Il pool non si connette finché non riceve la prima query.
// DATABASE_URL vale sia per il DB locale sia per Neon (sslmode=require).
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.DB_POOL_MAX) || 10,
});

module.exports = pool;
