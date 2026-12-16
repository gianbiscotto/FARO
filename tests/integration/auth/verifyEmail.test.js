const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const { hashToken, generateVerificationToken } = require('../../../src/services/tokenService');

describe('Integrazione: POST /api/auth/verify-email', () => {
  beforeEach(async () => {
    await cleanDb();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T08 - Attivazione account con token valido (AC-US01-04 / Scenario 4)', () => {
    test('aggiorna lo stato ad active, imposta consumed_at e risponde 200', async () => {
      // Setup: creo utente pending e token valido
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider)
         VALUES ('attivami', 'attiva@example.com', '$2b$12$dummyhashdummyhashdummyhash123', 'citizen', 'pending_verification', 'local')
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      const rawToken = generateVerificationToken();
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await query(
        `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, $3)`,
        [userId, tokenHash, expiresAt]
      );

      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: rawToken })
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: expect.stringMatching(/verificat|successo/i),
        data: {
          id: userId,
          status: 'active',
        },
      });

      // Verifica DB: status utente = active
      const updatedUser = await query('SELECT status FROM users WHERE id = $1', [userId]);
      expect(updatedUser.rows[0].status).toBe('active');

      // Verifica DB: consumed_at popolato
      const tokenRecord = await query('SELECT consumed_at FROM email_verification_tokens WHERE token_hash = $1', [tokenHash]);
      expect(tokenRecord.rows[0].consumed_at).not.toBeNull();
    });
  });

  describe('T09 - Token non valido o scaduto (AC-US01-05 / Scenario 5)', () => {
    test('restituisce 400 INVALID_TOKEN se il token non esiste', async () => {
      const fakeToken = generateVerificationToken();

      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: fakeToken })
        .expect(400);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'INVALID_TOKEN',
          message: expect.any(String),
        }),
      });
    });

    test('restituisce 400 INVALID_TOKEN se il token è già stato consumato', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider)
         VALUES ('consumato', 'consumato@example.com', '$2b$12$dummyhashdummyhashdummyhash123', 'citizen', 'active', 'local')
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      const rawToken = generateVerificationToken();
      const tokenHash = hashToken(rawToken);

      await query(
        `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at, consumed_at)
         VALUES ($1, $2, NOW() + INTERVAL '1 day', NOW())`,
        [userId, tokenHash]
      );

      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: rawToken })
        .expect(400);

      expect(response.body.error.code).toBe('INVALID_TOKEN');
    });

    test('restituisce 410 TOKEN_EXPIRED se il token è scaduto e non aggiorna lo stato', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider)
         VALUES ('scaduto', 'scaduto@example.com', '$2b$12$dummyhashdummyhashdummyhash123', 'citizen', 'pending_verification', 'local')
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      const rawToken = generateVerificationToken();
      const tokenHash = hashToken(rawToken);

      // Token scaduto 1 ora fa
      await query(
        `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, NOW() - INTERVAL '1 hour')`,
        [userId, tokenHash]
      );

      const response = await request(app)
        .post('/api/auth/verify-email')
        .send({ token: rawToken })
        .expect(410);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'TOKEN_EXPIRED',
          message: expect.any(String),
        }),
      });

      // L'utente deve rimanere pending_verification
      const user = await query('SELECT status FROM users WHERE id = $1', [userId]);
      expect(user.rows[0].status).toBe('pending_verification');

      // Il token non deve risultare consumato
      const tokenRow = await query('SELECT consumed_at FROM email_verification_tokens WHERE token_hash = $1', [tokenHash]);
      expect(tokenRow.rows[0].consumed_at).toBeNull();
    });
  });
});
