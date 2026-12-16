const express = require('express');
const userController = require('../controllers/userController');
const authenticateMiddleware = require('../middlewares/authenticateMiddleware');
const {
  validateUpdateProfileBody,
  validateRequestEmailChangeBody,
  validateConfirmEmailChangeBody,
  validateDeleteAccountBody,
} = require('../middlewares/profileValidationMiddleware');
const { emailChangeRateLimiter } = require('../middlewares/rateLimiterMiddleware');

const router = express.Router();

// Consultazione del profilo utente
router.get(
  '/profile',
  authenticateMiddleware,
  (req, res, next) => userController.getProfile(req, res, next)
);

// Aggiornamento nickname e/o lingua preferita
router.put(
  '/profile',
  authenticateMiddleware,
  validateUpdateProfileBody,
  (req, res, next) => userController.updateProfile(req, res, next)
);

// Richiesta di cambio indirizzo email
router.post(
  '/email/change-request',
  authenticateMiddleware,
  emailChangeRateLimiter,
  validateRequestEmailChangeBody,
  (req, res, next) => userController.requestEmailChange(req, res, next)
);

// Conferma cambio indirizzo email (non richiede sessione attiva)
router.post(
  '/email/confirm-change',
  validateConfirmEmailChangeBody,
  (req, res, next) => userController.confirmEmailChange(req, res, next)
);

// Cancellazione permanente account (Diritto all'Oblio - GDPR Art. 17)
router.delete(
  '/account',
  authenticateMiddleware,
  validateDeleteAccountBody,
  (req, res, next) => userController.deleteAccount(req, res, next)
);

module.exports = router;
