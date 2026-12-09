const jwtService = require('../../../src/services/jwtService');

describe('T01 - Generazione e verifica token JWT (AC-US02-01, AC-US02-04, RNF13)', () => {
  const mockUser = {
    userId: 'd290f1ee-6c54-4b01-90e6-d701748f0851',
    role: 'citizen',
    status: 'active',
    tokenVersion: 1,
  };

  test('genera token standard con claims completi, scope full_access e scadenza 24h', () => {
    const token = jwtService.generateAuthToken(mockUser);
    expect(typeof token).toBe('string');

    const decoded = jwtService.verifyToken(token);
    expect(decoded.sub).toBe(mockUser.userId);
    expect(decoded.role).toBe('citizen');
    expect(decoded.status).toBe('active');
    expect(decoded.tokenVersion).toBe(1);
    expect(decoded.scope).toBe('full_access');

    // Scadenza a 24 ore (86400s) con tolleranza di 5 secondi
    const duration = decoded.exp - decoded.iat;
    expect(duration).toBe(86400);
  });

  test('genera token provvisorio per cambio password con scope password_change e scadenza 30m', () => {
    const operatorUser = {
      userId: 'e4a2c3bb-9123-4871-bc01-112233445566',
      role: 'operator',
      tokenVersion: 1,
    };

    const tempToken = jwtService.generateTemporaryChangePasswordToken(operatorUser);
    expect(typeof tempToken).toBe('string');

    const decoded = jwtService.verifyToken(tempToken);
    expect(decoded.sub).toBe(operatorUser.userId);
    expect(decoded.role).toBe('operator');
    expect(decoded.tokenVersion).toBe(1);
    expect(decoded.scope).toBe('password_change');

    // Scadenza a 30 minuti (1800s)
    const duration = decoded.exp - decoded.iat;
    expect(duration).toBe(1800);
  });

  test('rigetta token con firma non valida o manomesso', () => {
    const validToken = jwtService.generateAuthToken(mockUser);
    const tamperedToken = `${validToken.slice(0, -5)}abcde`;

    expect(() => jwtService.verifyToken(tamperedToken)).toThrow();
  });

  test('rigetta token scaduto', () => {
    const expiredToken = jwtService.generateAuthToken(mockUser, { expiresIn: -10 });
    expect(() => jwtService.verifyToken(expiredToken)).toThrow();
  });
});
