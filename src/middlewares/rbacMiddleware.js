/**
 * Factory per il middleware RBAC basato sui ruoli utente.
 * @param  {...string} allowedRoles Ruoli autorizzati (es. 'citizen', 'operator')
 * @returns {Function} Express middleware
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Autenticazione richiesta per accedere alla risorsa.',
        },
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN_INSUFFICIENT_PERMISSIONS',
          message: 'Permessi insufficienti per accedere alla risorsa.',
        },
      });
    }

    return next();
  };
}

module.exports = {
  requireRole,
};
