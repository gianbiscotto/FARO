// dotenv va caricato prima di db.js, che legge DATABASE_URL all'import
require('dotenv').config({ quiet: true });

const app = require('./app');
const pool = require('./config/db');

const PORT = process.env.PORT || 3000;

async function main() {
  await pool.query('SELECT 1'); // verifica che il database risponda
  app.listen(PORT, () => {
    console.log(`FARO in ascolto su http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error('Avvio fallito: database non raggiungibile.', err.message);
  process.exit(1);
});
