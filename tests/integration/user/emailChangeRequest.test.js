const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../../../src/app');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const jwtService = require('../../../src/services/jwtService');
const { getSentEmails, clearSentEmails } = require('../../../src/services/emailService');

describe('Integrazione: POST /api/user/email/change-request', () => {
  beforeEach(async () => {
    await cleanDb();
    clearSentEmails();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T10 - Richiesta cambio email valida per utente locale (AC-US03-04 / Scenario 5)', () => {
    test('inserisce richiesta in email_change_requests (+24h), invia email e mantiene inalterata l email su users', async () => {
      const password = 'Password123!';
      const passwordHash = await bcrypt.hash(password, 12);
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'vecchia@example.com', $1, 'citizen', 'active', 'local', 'it', 1)
         RETURNING id`,
        [passwordHash]
      );
      const userId = userRes.rows[0].id;

      const token = jwtService.generateAuthToken({
        userId,
        role: 'citizen',
        status: 'active',
        tokenVersion: 1,
      });

      const response = await request(app)
        .post('/api/user/email/change-request')
        .set('Cookie', [`auth_token=${token}`])
        .send({
          newEmail: 'nuova@example.com',
          currentPassword: password,
        })
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: expect.any(String),
      });

      // L'email attuale su users rimane inalterata
      const userDb = await query('SELECT email FROM users WHERE id = $1', [userId]);
      expect(userDb.rows[0].email).toBe('vecchia@example.com');

      // Un record è stato inserito in email_change_requests con scadenza a circa 24 ore
      const reqDb = await query('SELECT * FROM email_change_requests WHERE user_id = $1', [userId]);
      expect(reqDb.rows.length).toBe(1);
      expect(reqDb.rows[0].new_email).toBe('nuova@example.com');
      expect(reqDb.rows[0].consumed_at).toBeNull();
      const expiresAt = new Date(reqDb.rows[0].expires_at).getTime();
      const now = Date.now();
      expect(expiresAt - now).toBeGreaterThan(23 * 3600 * 1000);
      expect(expiresAt - now).toBeLessThanOrEqual(24 * 3600 * 1000 + 60000);

      // Una mail è stata inviata al nuovo indirizzo con il link contenente il token
      const sent = getSentEmails();
      expect(sent.length).toBe(1);
      expect(sent[0].to).toBe('nuova@example.com');
      expect(sent[0].html || sent[0].text).toContain('/profile/confirm-email?token=');
    });
  });

  describe('T11 - Password attuale errata (AC-US03-04 / Scenario 6)', () => {
    test('risponde 401 INVALID_CREDENTIALS, non crea token né invia email', async () => {
      const passwordHash = await bcrypt.hash('Corretta123!', 12);
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'vecchia@example.com', $1, 'citizen', 'active', 'local', 'it', 1)
         RETURNING id`,
        [passwordHash]
      );
      const userId = userRes.rows[0].id;

      const token = jwtService.generateAuthToken({
        userId,
        role: 'citizen',
        status: 'active',
        tokenVersion: 1,
      });

      const response = await request(app)
        .post('/api/user/email/change-request')
        .set('Cookie', [`auth_token=${token}`])
        .send({
          newEmail: 'nuova@example.com',
          currentPassword: 'PasswordSbagliata!',
        })
        .expect('Content-Type', /json/)
        .expect(401);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'INVALID_CREDENTIALS',
        }),
      });

      const reqDb = await query('SELECT * FROM email_change_requests WHERE user_id = $1', [userId]);
      expect(reqDb.rows.length).toBe(0);
      expect(getSentEmails().length).toBe(0);
    });
  });

  describe('T12 - Blocco cambio email per Google SSO e Operatori (AC-US03-06 / Scenario 7)', () => {
    test('risponde 403 EMAIL_CHANGE_NOT_PERMITTED per utente Google SSO', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, google_id, preferred_language, token_version)
         VALUES ('google_user', 'google@example.com', NULL, 'citizen', 'active', 'google', 'google-12345', 'it', 1)
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      const token = jwtService.generateAuthToken({
        userId,
        role: 'citizen',
        status: 'active',
        tokenVersion: 1,
      });

      const response = await request(app)
        .post('/api/user/email/change-request')
        .set('Cookie', [`auth_token=${token}`])
        .send({
          newEmail: 'nuova@example.com',
          currentPassword: 'QualsiasiPassword!',
        })
        .expect('Content-Type', /json/)
        .expect(403);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'EMAIL_CHANGE_NOT_PERMITTED',
        }),
      });
    });

    test('risponde 403 EMAIL_CHANGE_NOT_PERMITTED per utente con ruolo operator', async () => {
      const passwordHash = await bcrypt.hash('Operatore123!', 12);
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('operatore_tn', 'operatore@comune.trento.it', $1, 'operator', 'active', 'local', 'it', 1)
         RETURNING id`,
        [passwordHash]
      );
      const userId = userRes.rows[0].id;

      const token = jwtService.generateAuthToken({
        userId,
        role: 'operator',
        status: 'active',
        tokenVersion: 1,
      });

      const response = await request(app)
        .post('/api/user/email/change-request')
        .set('Cookie', [`auth_token=${token}`])
        .send({
          newEmail: 'nuova.operatore@comune.trento.it',
          currentPassword: 'Operatore123!',
        })
        .expect('Content-Type', /json/)
        .expect(403);

      expect(response.body.error.code).toBe('EMAIL_CHANGE_NOT_PERMITTED');
    });
  });

  describe('T13 - Nuova email già registrata (AC-US03-04)', () => {
    test('risponde 409 EMAIL_ALREADY_EXISTS se la nuova email appartiene a un altro account (case-insensitive)', async () => {
      await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('altro_utente', 'occupata@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)`
      );

      const passwordHash = await bcrypt.hash('Password123!', 12);
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'vecchia@example.com', $1, 'citizen', 'active', 'local', 'it', 1)
         RETURNING id`,
        [passwordHash]
      );
      const userId = userRes.rows[0].id;

      const token = jwtService.generateAuthToken({
        userId,
        role: 'citizen',
        status: 'active',
        tokenVersion: 1,
      });

      const response = await request(app)
        .post('/api/user/email/change-request')
        .set('Cookie', [`auth_token=${token}`])
        .send({
          newEmail: 'OCCUPATA@example.com',
          currentPassword: 'Password123!',
        })
        .expect('Content-Type', /json/)
        .expect(409);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'EMAIL_ALREADY_EXISTS',
        }),
      });
    });
  });

  describe('T14 - Rate limiting cambio email (AC-US03-04, RNF13)', () => {
    test('blocca la 4a richiesta nell arco di 1 ora dallo stesso utente con 429 Too Many Requests', async () => {
      const password = 'Password123!';
      const passwordHash = await bcrypt.hash(password, 12);
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'vecchia@example.com', $1, 'citizen', 'active', 'local', 'it', 1)
         RETURNING id`,
        [passwordHash]
      );
      const userId = userRes.rows[0].id;

      const token = jwtService.generateAuthToken({
        userId,
        role: 'citizen',
        status: 'active',
        tokenVersion: 1,
      });

      // Eseguiamo 3 richieste valide consentite
      for (let i = 1; i <= 3; i++) {
        const res = await request(app)
          .post('/api/user/email/change-request')
          .set('Cookie', [`auth_token=${token}`])
          .send({
            newEmail: `nuova${i}@example.com`,
            currentPassword: password,
          });
        expect(res.status).toBe(200);
      }

      // La 4a richiesta deve essere bloccata con 429
      const blockedRes = await request(app)
        .post('/api/user/email/change-request')
        .set('Cookie', [`auth_token=${token}`])
        .send({
          newEmail: 'nuova4@example.com',
          currentPassword: password,
        });

      expect(blockedRes.status).toBe(429);
      expect(blockedRes.body.success).toBe(false);
      expect(['RATE_LIMIT_EXCEEDED', 'TOO_MANY_REQUESTS']).toContain(blockedRes.body.error.code);
    });
  });
});
