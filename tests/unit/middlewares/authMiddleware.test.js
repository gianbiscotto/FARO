const authenticateMiddleware = require('../../../src/middlewares/authenticateMiddleware');
const jwtService = require('../../../src/services/jwtService');
const userRepository = require('../../../src/repositories/userRepository');

describe('T03 - Middleware autenticazione cookie auth_token (AC-US02-07, RNF13)', () => {
  let req, res, next;

  beforeEach(() => {
    req = {
      cookies: {},
      originalUrl: '/api/auth/me',
      path: '/me',
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    next = jest.fn();
    jest.restoreAllMocks();
  });

  test('rigetta con 401 Unauthorized se il cookie auth_token è assente', async () => {
    await authenticateMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'UNAUTHORIZED',
        }),
      })
    );
    expect(next).not.toHaveBeenCalled();
  });

  test('rigetta con 401 Unauthorized se il token non è valido o è scaduto', async () => {
    req.cookies.auth_token = 'invalid.jwt.token';
    jest.spyOn(jwtService, 'verifyToken').mockImplementation(() => {
      throw new Error('jwt invalid');
    });

    await authenticateMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'UNAUTHORIZED',
        }),
      })
    );
    expect(next).not.toHaveBeenCalled();
  });

  test('rigetta con 401 Unauthorized se tokenVersion nel token non coincide con quella a DB (token revocato)', async () => {
    req.cookies.auth_token = 'valid.jwt.token';
    jest.spyOn(jwtService, 'verifyToken').mockReturnValue({
      sub: 'user-uuid-1234',
      role: 'citizen',
      status: 'active',
      tokenVersion: 1,
      scope: 'full_access',
    });

    jest.spyOn(userRepository, 'findByIdWithTokenVersion').mockResolvedValue({
      id: 'user-uuid-1234',
      status: 'active',
      token_version: 2, // Versione revocata
    });

    await authenticateMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'UNAUTHORIZED',
        }),
      })
    );
    expect(next).not.toHaveBeenCalled();
  });

  test('rigetta con 403 PASSWORD_CHANGE_REQUIRED se token ha scope password_change su route ordinaria', async () => {
    req.cookies.auth_token = 'temp.jwt.token';
    req.originalUrl = '/api/auth/me';

    jest.spyOn(jwtService, 'verifyToken').mockReturnValue({
      sub: 'operator-uuid-999',
      role: 'operator',
      tokenVersion: 1,
      scope: 'password_change',
    });

    jest.spyOn(userRepository, 'findByIdWithTokenVersion').mockResolvedValue({
      id: 'operator-uuid-999',
      status: 'active',
      token_version: 1,
      must_change_password: true,
    });

    await authenticateMiddleware(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'PASSWORD_CHANGE_REQUIRED',
        }),
      })
    );
    expect(next).not.toHaveBeenCalled();
  });

  test('consente accesso a POST /api/auth/change-password con token avente scope password_change', async () => {
    req.cookies.auth_token = 'temp.jwt.token';
    req.originalUrl = '/api/auth/change-password';

    const decoded = {
      sub: 'operator-uuid-999',
      role: 'operator',
      tokenVersion: 1,
      scope: 'password_change',
    };

    jest.spyOn(jwtService, 'verifyToken').mockReturnValue(decoded);
    jest.spyOn(userRepository, 'findByIdWithTokenVersion').mockResolvedValue({
      id: 'operator-uuid-999',
      status: 'active',
      token_version: 1,
      must_change_password: true,
    });

    await authenticateMiddleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.user).toBeDefined();
    expect(req.user.id).toBe('operator-uuid-999');
    expect(req.user.scope).toBe('password_change');
  });

  test('consente accesso e inietta req.user se il token è valido e tokenVersion coincide', async () => {
    req.cookies.auth_token = 'valid.jwt.token';

    const decoded = {
      sub: 'user-uuid-1234',
      role: 'citizen',
      status: 'active',
      tokenVersion: 1,
      scope: 'full_access',
    };

    jest.spyOn(jwtService, 'verifyToken').mockReturnValue(decoded);
    jest.spyOn(userRepository, 'findByIdWithTokenVersion').mockResolvedValue({
      id: 'user-uuid-1234',
      status: 'active',
      token_version: 1,
      must_change_password: false,
    });

    await authenticateMiddleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.user).toBeDefined();
    expect(req.user.id).toBe('user-uuid-1234');
    expect(req.user.role).toBe('citizen');
  });
});
