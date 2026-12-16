const { requireRole } = require('../../../src/middlewares/rbacMiddleware');

describe('T04 - Middleware RBAC di autorizzazione ruoli (AC-US02-07, RF2, RNF13)', () => {
  let req, res, next;

  beforeEach(() => {
    req = { user: null };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    next = jest.fn();
  });

  test('consente il transito se il ruolo dell’utente soddisfa il ruolo richiesto', () => {
    req.user = { id: 'u1', role: 'operator' };
    const middleware = requireRole('operator');

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  test('consente il transito se il ruolo è presente tra i molteplici ruoli ammessi', () => {
    req.user = { id: 'u1', role: 'citizen' };
    const middleware = requireRole('citizen', 'operator');

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
  });

  test('blocca con 403 FORBIDDEN_INSUFFICIENT_PERMISSIONS se un cittadino accede a risorsa operatore', () => {
    req.user = { id: 'u1', role: 'citizen' };
    const middleware = requireRole('operator');

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'FORBIDDEN_INSUFFICIENT_PERMISSIONS',
        }),
      })
    );
  });

  test('blocca con 401 UNAUTHORIZED se req.user non è presente', () => {
    req.user = null;
    const middleware = requireRole('citizen');

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });
});
