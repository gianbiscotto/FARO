const env = require('./config/env');
const app = require('./app');
const pool = require('./config/db');

const PORT = env.PORT;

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
