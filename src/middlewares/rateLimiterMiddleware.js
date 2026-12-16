const rateLimit = require('express-rate-limit');
const { MemoryStore } = rateLimit;

const registerStore = new MemoryStore();
const resendStore = new MemoryStore();

const registerRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minuti
  max: 5, // max 5 richieste per IP
  standardHeaders: true,
  legacyHeaders: false,
  store: registerStore,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Troppi tentativi di registrazione. Riprova tra 15 minuti.',
      },
    });
  },
});

const resendRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minuti
  max: 3, // max 3 richieste per IP/email
  standardHeaders: true,
  legacyHeaders: false,
  store: resendStore,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Troppi tentativi di reinoltro del link di verifica. Riprova tra 15 minuti.',
      },
    });
  },
});

const { resetLoginRateLimiter } = require('./loginRateLimiterMiddleware');

function resetRateLimiters() {
  registerStore.resetAll();
  resendStore.resetAll();
  resetLoginRateLimiter();
}

module.exports = {
  registerRateLimiter,
  resendRateLimiter,
  resetRateLimiters,
};
