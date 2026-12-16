const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const { clearSentEmails, getSentEmails } = require('../../../src/services/emailService');
const { hashToken, generateVerificationToken } = require('../../../src/services/tokenService');

describe('Integrazione: POST /api/auth/resend-verification', () => {
  beforeEach(async () => {
    await cleanDb();
    clearSentEmails();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T10 - Reinoltro link di verifica e anti-enumerazione (AC-US01-05 / Scenario 6)', () => {
    test('invalida vecchi token pendenti, crea nuovo token a 24h, invia email e risponde 200 per utente pending', async () => {
      // Setup utente pending con vecchio token
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider)
         VALUES ('pending_user', 'pending@example.com', '$2b$12$dummyhashdummyhashdummyhash123', 'citizen', 'pending_verification', 'local')
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      const oldRawToken = generateVerificationToken();
      const oldHash = hashToken(oldRawToken);
      await query(
        `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '12 hours')`,
        [userId, oldHash]
      );

      const response = await request(app)
        .post('/api/auth/resend-verification')
        .send({ email: 'pending@example.com' })
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: expect.stringMatching(/riceverai a breve un nuovo link/i),
      });

      // Verifica DB: il vecchio token non deve più essere utilizzabile (eliminato o marcato consumato)
      const oldTokenCheck = await query('SELECT * FROM email_verification_tokens WHERE token_hash = $1', [oldHash]);
      const isOldInvalidated = oldTokenCheck.rows.length === 0 || oldTokenCheck.rows[0].consumed_at !== null;
      expect(isOldInvalidated).toBe(true);

      // Nuovo token presente
      const tokens = await query('SELECT * FROM email_verification_tokens WHERE user_id = $1 AND consumed_at IS NULL', [userId]);
      expect(tokens.rows.length).toBe(1);
      expect(tokens.rows[0].token_hash).not.toBe(oldHash);

      // Email inviata con il nuovo token
      const sent = getSentEmails();
      expect(sent.length).toBe(1);
      expect(sent[0].to).toBe('pending@example.com');
    });

    test('restituisce risposta 200 generica (anti-enumerazione) se l’email non esiste e non invia email', async () => {
      const response = await request(app)
        .post('/api/auth/resend-verification')
        .send({ email: 'inesistente@example.com' })
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: expect.stringMatching(/riceverai a breve un nuovo link/i),
      });

      expect(getSentEmails().length).toBe(0);
    });

    test('restituisce risposta 200 generica (anti-enumerazione) se l’utente è già active e non invia email', async () => {
      await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider)
         VALUES ('active_user', 'active@example.com', '$2b$12$dummyhashdummyhashdummyhash123', 'citizen', 'active', 'local')`
      );

      const response = await request(app)
        .post('/api/auth/resend-verification')
        .send({ email: 'active@example.com' })
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: expect.stringMatching(/riceverai a breve un nuovo link/i),
      });

      expect(getSentEmails().length).toBe(0);
    });

    test('restituisce 400 VALIDATION_ERROR se l’email è sintatticamente non valida', async () => {
      const response = await request(app)
        .post('/api/auth/resend-verification')
        .send({ email: 'formato-invalido' })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
