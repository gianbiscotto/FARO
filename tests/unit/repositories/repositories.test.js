const userRepository = require('../../../src/repositories/userRepository');
const tokenRepository = require('../../../src/repositories/tokenRepository');
const emailChangeRepository = require('../../../src/repositories/emailChangeRepository');
const { cleanDb, closeDb, setupTestStubs, query } = require('../../helpers/testDb');

describe('Repository Pattern (UserRepository & TokenRepository & EmailChangeRepository)', () => {
  beforeAll(async () => {
    await setupTestStubs();
  });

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

    test('updateProfile aggiorna nickname e preferred_language', async () => {
      const user = await userRepository.createUser({
        nickname: 'test_update_prof',
        email: 'prof@example.com',
        passwordHash: '$2b$12$dummyhash',
        status: 'active',
      });

      const updated = await userRepository.updateProfile(user.id, {
        nickname: 'new_nick_prof',
        preferredLanguage: 'de',
      });

      expect(updated.nickname).toBe('new_nick_prof');
      expect(updated.preferred_language).toBe('de');
    });

    test('findByNicknameCaseInsensitive e findByEmailCaseInsensitive con esclusione utente', async () => {
      const user1 = await userRepository.createUser({
        nickname: 'user_one',
        email: 'user1@example.com',
        passwordHash: '$2b$12$dummyhash',
      });
      const user2 = await userRepository.createUser({
        nickname: 'user_two',
        email: 'user2@example.com',
        passwordHash: '$2b$12$dummyhash',
      });

      const matchOwn = await userRepository.findByNicknameCaseInsensitive('USER_ONE', user1.id);
      expect(matchOwn).toBeNull();

      const matchOther = await userRepository.findByNicknameCaseInsensitive('USER_ONE', user2.id);
      expect(matchOther).not.toBeNull();
      expect(matchOther.id).toBe(user1.id);

      const matchEmailOwn = await userRepository.findByEmailCaseInsensitive('USER1@EXAMPLE.COM', user1.id);
      expect(matchEmailOwn).toBeNull();

      const matchEmailOther = await userRepository.findByEmailCaseInsensitive('USER1@EXAMPLE.COM', user2.id);
      expect(matchEmailOther).not.toBeNull();
      expect(matchEmailOther.id).toBe(user1.id);
    });

    test('updateEmail aggiorna email e updated_at', async () => {
      const user = await userRepository.createUser({
        nickname: 'user_email_test',
        email: 'old@example.com',
        passwordHash: '$2b$12$dummyhash',
      });

      const updated = await userRepository.updateEmail(user.id, 'new@example.com');
      expect(updated.email).toBe('new@example.com');
    });

    test('softDeleteAndAnonymize esegue soft delete, dissocia segnalazioni e rimuove NoGoZone', async () => {
      const user = await userRepository.createUser({
        nickname: 'to_delete',
        email: 'delete_me@example.com',
        passwordHash: '$2b$12$dummyhash',
      });

      // Creazione report e no_go_zone collegati all'utente
      const rep = await query('INSERT INTO reports (author_user_id) VALUES ($1) RETURNING id', [user.id]);
      await query('INSERT INTO no_go_zones (user_id) VALUES ($1)', [user.id]);

      const deleted = await userRepository.softDeleteAndAnonymize(user.id, {
        email: `deleted_${user.id}@deleted.local`,
        nickname: `utente_eliminato_${user.id.substring(0, 8)}`,
      });

      expect(deleted.status).toBe('deleted');
      expect(deleted.email).toBe(`deleted_${user.id}@deleted.local`);
      expect(deleted.nickname).toBe(`utente_eliminato_${user.id.substring(0, 8)}`);
      expect(deleted.password_hash).toBeNull();
      expect(deleted.deleted_at).not.toBeNull();

      const repDb = await query('SELECT author_user_id FROM reports WHERE id = $1', [rep.rows[0].id]);
      expect(repDb.rows[0].author_user_id).toBeNull();

      const ngzDb = await query('SELECT * FROM no_go_zones WHERE user_id = $1', [user.id]);
      expect(ngzDb.rows.length).toBe(0);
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

  describe('EmailChangeRepository', () => {
    test('createRequest, findValidByTokenHash, findByTokenHash, markConsumed e invalidatePendingRequestsForUser', async () => {
      const user = await userRepository.createUser({
        nickname: 'email_change_user',
        email: 'orig@example.com',
        passwordHash: '$2b$12$dummyhash',
      });

      const tokenHash = 'c'.repeat(64);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const req = await emailChangeRepository.createRequest({
        userId: user.id,
        newEmail: 'dest@example.com',
        tokenHash,
        expiresAt,
      });

      expect(req.id).toBeDefined();
      expect(req.user_id).toBe(user.id);
      expect(req.new_email).toBe('dest@example.com');

      const foundValid = await emailChangeRepository.findValidByTokenHash(tokenHash);
      expect(foundValid).not.toBeNull();
      expect(foundValid.id).toBe(req.id);

      const consumed = await emailChangeRepository.markConsumed(req.id);
      expect(consumed.consumed_at).not.toBeNull();

      const notFoundValid = await emailChangeRepository.findValidByTokenHash(tokenHash);
      expect(notFoundValid).toBeNull();

      const foundByHash = await emailChangeRepository.findByTokenHash(tokenHash);
      expect(foundByHash).not.toBeNull();
      expect(foundByHash.consumed_at).not.toBeNull();

      // Invalida richieste pendenti
      const tokenHash2 = 'd'.repeat(64);
      await emailChangeRepository.createRequest({
        userId: user.id,
        newEmail: 'dest2@example.com',
        tokenHash: tokenHash2,
        expiresAt,
      });

      const invalidated = await emailChangeRepository.invalidatePendingRequestsForUser(user.id);
      expect(invalidated.length).toBe(1);

      expect(await emailChangeRepository.findValidByTokenHash(tokenHash2)).toBeNull();
    });
  });
});
