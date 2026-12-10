const rateLimit = require('express-rate-limit');
const { MemoryStore } = rateLimit;

const loginStore = new MemoryStore();

// AC-US02-09: max 5 tentativi FALLITI per combinazione IP + email in 15 minuti.
// - skipSuccessfulRequests: i login riusciti (status < 400) non vengono contati,
//   altrimenti un utente che entra ed esce 6 volte verrebbe bloccato.
// - keyGenerator: IP + email, così un tentativo su un'email non blocca le altre
//   email dallo stesso IP (es. rete universitaria condivisa).
const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minuti
  max: 5, // max 5 tentativi falliti
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return `${req.ip}|${email}`;
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: loginStore,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Troppi tentativi di accesso falliti. Riprova tra 15 minuti.',
      },
    });
  },
});

function resetLoginRateLimiter() {
  loginStore.resetAll();
}

module.exports = {
  loginRateLimiter,
  resetLoginRateLimiter,
};
