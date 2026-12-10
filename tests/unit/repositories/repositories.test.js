const userRepository = require('../../../src/repositories/userRepository');
const tokenRepository = require('../../../src/repositories/tokenRepository');
const { cleanDb, closeDb } = require('../../helpers/testDb');

describe('Repository Pattern (UserRepository & TokenRepository)', () => {
  beforeEach(async () => {
    await cleanDb();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('UserRepository', () => {
    test('createUser e findByEmail / findByNickname case-insensitive', async () => {
      const user = await userRepository.createUser({
        nickname: 'mario_rossi',
        email: 'Mario.Rossi@example.com',
        passwordHash: '$2b$12$dummyhashforuserrepotesthash12345678',
        role: 'citizen',
        status: 'pending_verification',
        authProvider: 'local',
      });

      expect(user.id).toBeDefined();
      expect(user.nickname).toBe('mario_rossi');
      expect(user.email).toBe('Mario.Rossi@example.com');

      const byEmail = await userRepository.findByEmail('mario.rossi@example.com');
      expect(byEmail).not.toBeNull();
      expect(byEmail.id).toBe(user.id);

      const byNick = await userRepository.findByNickname('MARIO_ROSSI');
      expect(byNick).not.toBeNull();
      expect(byNick.id).toBe(user.id);
    });

    test('updateStatus aggiorna lo stato e updated_at', async () => {
      const user = await userRepository.createUser({
        nickname: 'test_status',
        email: 'status@example.com',
        passwordHash: '$2b$12$dummyhashforuserrepotesthash12345678',
      });

      const updated = await userRepository.updateStatus(user.id, 'active');
      expect(updated.status).toBe('active');
    });

    test('linkGoogleAccount associa google_id mantenendo auth_provider=local', async () => {
      const user = await userRepository.createUser({
        nickname: 'test_link',
        email: 'link@example.com',
        passwordHash: '$2b$12$dummyhashforuserrepotesthash12345678',
        status: 'active',
      });

      const linked = await userRepository.linkGoogleAccount(user.id, 'google-id-12345');
      expect(linked.google_id).toBe('google-id-12345');
      expect(linked.auth_provider).toBe('local');
    });

    test('promotePendingToGoogle promuove ad active, azzera password_hash e imposta provider google', async () => {
      const user = await userRepository.createUser({
        nickname: 'test_pending_to_google',
        email: 'victim@example.com',
        passwordHash: '$2b$12$dummyhashforuserrepotesthash12345678',
        status: 'pending_verification',
      });

      const promoted = await userRepository.promotePendingToGoogle(user.id, 'google-victim-999');
      expect(promoted.status).toBe('active');
      expect(promoted.auth_provider).toBe('google');
      expect(promoted.password_hash).toBeNull();
      expect(promoted.google_id).toBe('google-victim-999');
    });
  });

  describe('TokenRepository', () => {
    test('createEmailVerificationToken, findValidToken, markTokenConsumed e invalidatePendingTokensForUser', async () => {
      const user = await userRepository.createUser({
        nickname: 'token_user',
        email: 'token.user@example.com',
        passwordHash: '$2b$12$dummyhashforuserrepotesthash12345678',
      });

      const tokenHash = 'a'.repeat(64);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const token = await tokenRepository.createEmailVerificationToken({
        userId: user.id,
        tokenHash,
        expiresAt,
      });

      expect(token.id).toBeDefined();
      expect(token.user_id).toBe(user.id);

      // Cerca token valido
      const found = await tokenRepository.findValidToken(tokenHash);
      expect(found).not.toBeNull();
      expect(found.id).toBe(token.id);

      // Consuma token
      const consumed = await tokenRepository.markTokenConsumed(token.id);
      expect(consumed.consumed_at).not.toBeNull();

      // Ora findValidToken non deve più trovarlo
      const notFound = await tokenRepository.findValidToken(tokenHash);
      expect(notFound).toBeNull();

      // Invalida pending tokens per utente
      const tokenHash2 = 'b'.repeat(64);
      await tokenRepository.createEmailVerificationToken({
        userId: user.id,
        tokenHash: tokenHash2,
        expiresAt,
      });

      const invalidated = await tokenRepository.invalidatePendingTokensForUser(user.id);
      expect(invalidated.length).toBe(1);

      const stillValid = await tokenRepository.findValidToken(tokenHash2);
      expect(stillValid).toBeNull();
    });
  });
});
