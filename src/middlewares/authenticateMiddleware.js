const jwtService = require('../services/jwtService');
const userRepository = require('../repositories/userRepository');

async function authenticateMiddleware(req, res, next) {
  const token =
    req.cookies?.auth_token ||
    (req.headers?.authorization ? req.headers.authorization.replace(/^Bearer\s+/i, '') : null);

  if (!token) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Autenticazione richiesta.',
      },
    });
  }

  let decoded;
  try {
    decoded = jwtService.verifyToken(token);
  } catch {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Token di sessione non valido o scaduto.',
      },
    });
  }

  const user = await userRepository.findByIdWithTokenVersion(decoded.sub);
  if (!user || user.token_version !== decoded.tokenVersion) {
    return res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Sessione non valida o revocata.',
      },
    });
  }

  if (user.status !== 'active') {
    return res.status(403).json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Accesso non consentito per lo stato attuale dell\'account.',
      },
    });
  }

  if (decoded.scope === 'password_change') {
    const isChangePasswordRoute =
      (req.originalUrl && req.originalUrl.includes('/api/auth/change-password')) ||
      (req.path && req.path === '/change-password');

    if (!isChangePasswordRoute) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'PASSWORD_CHANGE_REQUIRED',
          message: 'È necessario aggiornare la password prima di accedere alle funzionalità dell\'applicazione.',
        },
      });
    }
  }

  req.user = {
    ...user,
    id: user.id,
    role: user.role || decoded.role,
    status: user.status || decoded.status,
    scope: decoded.scope,
  };

  return next();
}

module.exports = authenticateMiddleware;
