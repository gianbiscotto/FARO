const express = require('express');
const authController = require('../controllers/authController');
const {
  validateRegisterBody,
  validateVerifyEmailBody,
  validateResendBody,
  validateLoginBody,
  validateChangePasswordBody,
} = require('../middlewares/validationMiddleware');
const {
  registerRateLimiter,
  resendRateLimiter,
} = require('../middlewares/rateLimiterMiddleware');
const { loginRateLimiter } = require('../middlewares/loginRateLimiterMiddleware');
const authenticateMiddleware = require('../middlewares/authenticateMiddleware');

const router = express.Router();

// Registrazione classica
router.post(
  '/register',
  registerRateLimiter,
  validateRegisterBody,
  (req, res, next) => authController.register(req, res, next)
);

// Verifica email
router.post(
  '/verify-email',
  validateVerifyEmailBody,
  (req, res, next) => authController.verifyEmail(req, res, next)
);

// Reinoltro link di verifica
router.post(
  '/resend-verification',
  resendRateLimiter,
  validateResendBody,
  (req, res, next) => authController.resendVerification(req, res, next)
);

// Login con credenziali
router.post(
  '/login',
  loginRateLimiter,
  validateLoginBody,
  (req, res, next) => authController.login(req, res, next)
);

// Cambio password (operatore primo accesso o ordinario)
router.post(
  '/change-password',
  authenticateMiddleware,
  validateChangePasswordBody,
  (req, res, next) => authController.changePassword(req, res, next)
);

// Introspezione profilo sessione attiva
router.get(
  '/me',
  authenticateMiddleware,
  (req, res, next) => authController.me(req, res, next)
);

// Logout e invalidazione sessione
router.post(
  '/logout',
  (req, res, next) => authController.logout(req, res, next)
);

// Google SSO OAuth 2.0
router.get('/google', (req, res, next) => authController.googleRedirect(req, res, next));
router.get('/google/callback', (req, res, next) => authController.googleCallback(req, res, next));

module.exports = router;
