const rateLimit = require('express-rate-limit');
const { MemoryStore } = rateLimit;

const loginStore = new MemoryStore();

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minuti
  max: 5, // max 5 tentativi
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
