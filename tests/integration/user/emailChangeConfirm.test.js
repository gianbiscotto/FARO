const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const tokenService = require('../../../src/services/tokenService');

describe('Integrazione: POST /api/user/email/confirm-change', () => {
  beforeEach(async () => {
    await cleanDb();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T15 - Conferma cambio email con token valido (AC-US03-05 / Scenario 8)', () => {
    test('aggiorna email su users, imposta consumed_at e risponde 200 OK anche senza sessione attiva', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'vecchia@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      const rawToken = tokenService.generateVerificationToken();
      const tokenHash = tokenService.hashToken(rawToken);

      await query(
        `INSERT INTO email_change_requests (user_id, new_email, token_hash, expires_at)
         VALUES ($1, 'nuova@example.com', $2, CURRENT_TIMESTAMP + INTERVAL '24 hours')`,
        [userId, tokenHash]
      );

      // Chiamata non autenticata (senza cookie)
      const response = await request(app)
        .post('/api/user/email/confirm-change')
        .send({ token: rawToken })
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: expect.any(String),
        data: {
          email: 'nuova@example.com',
        },
      });

      // Verifica DB: email utente aggiornata
      const userDb = await query('SELECT email FROM users WHERE id = $1', [userId]);
      expect(userDb.rows[0].email).toBe('nuova@example.com');

      // Verifica DB: token consumato
      const reqDb = await query('SELECT consumed_at FROM email_change_requests WHERE token_hash = $1', [tokenHash]);
      expect(reqDb.rows[0].consumed_at).not.toBeNull();
    });
  });

  describe('T16 - Token scaduto o già consumato (AC-US03-05 / Scenario 9)', () => {
    test('risponde 410 TOKEN_EXPIRED per token scaduto (> 24h) e non modifica email', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'vecchia@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      const rawToken = tokenService.generateVerificationToken();
      const tokenHash = tokenService.hashToken(rawToken);

      await query(
        `INSERT INTO email_change_requests (user_id, new_email, token_hash, expires_at)
         VALUES ($1, 'nuova@example.com', $2, CURRENT_TIMESTAMP - INTERVAL '1 hour')`,
        [userId, tokenHash]
      );

      const response = await request(app)
        .post('/api/user/email/confirm-change')
        .send({ token: rawToken })
        .expect('Content-Type', /json/)
        .expect(410);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'TOKEN_EXPIRED',
        }),
      });

      const userDb = await query('SELECT email FROM users WHERE id = $1', [userId]);
      expect(userDb.rows[0].email).toBe('vecchia@example.com');
    });

    test('risponde 400 INVALID_TOKEN per token inesistente, manomesso o già consumato', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'vecchia@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      const rawToken = tokenService.generateVerificationToken();
      const tokenHash = tokenService.hashToken(rawToken);

      await query(
        `INSERT INTO email_change_requests (user_id, new_email, token_hash, expires_at, consumed_at)
         VALUES ($1, 'nuova@example.com', $2, CURRENT_TIMESTAMP + INTERVAL '24 hours', CURRENT_TIMESTAMP)`,
        [userId, tokenHash]
      );

      const consumedRes = await request(app)
        .post('/api/user/email/confirm-change')
        .send({ token: rawToken })
        .expect('Content-Type', /json/)
        .expect(400);

      expect(consumedRes.body.error.code).toBe('INVALID_TOKEN');

      const nonExistentRes = await request(app)
        .post('/api/user/email/confirm-change')
        .send({ token: 'nonexistenttokennonexistenttokennonexistenttokennonexistenttoken' })
        .expect(400);

      expect(nonExistentRes.body.error.code).toBe('INVALID_TOKEN');
    });
  });

  describe('T17 - Collisione concorrente in fase di conferma (AC-US03-05)', () => {
    test('risponde 409 EMAIL_ALREADY_EXISTS se la nuova email è stata registrata da un altro utente prima della conferma', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'vecchia@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      const rawToken = tokenService.generateVerificationToken();
      const tokenHash = tokenService.hashToken(rawToken);

      await query(
        `INSERT INTO email_change_requests (user_id, new_email, token_hash, expires_at)
         VALUES ($1, 'contesa@example.com', $2, CURRENT_TIMESTAMP + INTERVAL '24 hours')`,
        [userId, tokenHash]
      );

      // Un terzo utente si registra con contesa@example.com prima della conferma
      await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('terzo_utente', 'contesa@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)`
      );

      const response = await request(app)
        .post('/api/user/email/confirm-change')
        .send({ token: rawToken })
        .expect('Content-Type', /json/)
        .expect(409);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'EMAIL_ALREADY_EXISTS',
        }),
      });

      // L'email dell'utente originale non è cambiata
      const userDb = await query('SELECT email FROM users WHERE id = $1', [userId]);
      expect(userDb.rows[0].email).toBe('vecchia@example.com');
    });
  });
});
