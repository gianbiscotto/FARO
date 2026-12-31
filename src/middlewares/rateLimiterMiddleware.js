const rateLimit = require('express-rate-limit');
const { MemoryStore } = rateLimit;

const registerStore = new MemoryStore();
const resendStore = new MemoryStore();
const emailChangeStore = new MemoryStore();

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

const emailChangeRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 60 minuti
  max: 3, // max 3 richieste per utente ogni 60 minuti
  standardHeaders: true,
  legacyHeaders: false,
  store: emailChangeStore,
  keyGenerator: (req) => {
    return req.user?.userId || req.user?.id || req.ip;
  },
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Limite richieste superato. Puoi effettuare al massimo 3 richieste di cambio email ogni ora.',
      },
    });
  },
});

const { resetLoginRateLimiter } = require('./loginRateLimiterMiddleware');

function resetRateLimiters() {
  registerStore.resetAll();
  resendStore.resetAll();
  emailChangeStore.resetAll();
  resetLoginRateLimiter();
}

module.exports = {
  registerRateLimiter,
  resendRateLimiter,
  emailChangeRateLimiter,
  resetRateLimiters,
};
