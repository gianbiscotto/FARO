const express = require('express');
const authController = require('../controllers/authController');
const {
  validateRegisterBody,
  validateVerifyEmailBody,
  validateResendBody,
} = require('../middlewares/validationMiddleware');
const {
  registerRateLimiter,
  resendRateLimiter,
} = require('../middlewares/rateLimiterMiddleware');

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

// Google SSO OAuth 2.0
router.get('/google', (req, res, next) => authController.googleRedirect(req, res, next));
router.get('/google/callback', (req, res, next) => authController.googleCallback(req, res, next));

module.exports = router;
