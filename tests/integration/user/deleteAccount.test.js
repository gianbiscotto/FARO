const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../../../src/app');
const { cleanDb, closeDb, query, setupTestStubs } = require('../../helpers/testDb');
const jwtService = require('../../../src/services/jwtService');

describe('Integrazione: DELETE /api/user/account', () => {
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

  describe('T18 - Cancellazione account cittadino locale (AC-US03-07 / Scenario 10)', () => {
    test('esegue soft delete e anonimizzazione GDPR, dissocia segnalazioni, elimina NoGoZone e revoca cookie', async () => {
      const password = 'Password123!';
      const passwordHash = await bcrypt.hash(password, 12);
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'mario.rossi@example.com', $1, 'citizen', 'active', 'local', 'it', 1)
         RETURNING id`,
        [passwordHash]
      );
      const userId = userRes.rows[0].id;

      // Inseriamo stub di segnalazioni dell'utente e di NoGoZone
      const repRes = await query(
        'INSERT INTO reports (author_user_id) VALUES ($1) RETURNING id',
        [userId]
      );
      const reportId = repRes.rows[0].id;

      await query(
        'INSERT INTO no_go_zones (user_id) VALUES ($1)',
        [userId]
      );

      const token = jwtService.generateAuthToken({
        userId,
        role: 'citizen',
        status: 'active',
        tokenVersion: 1,
      });

      const response = await request(app)
        .delete('/api/user/account')
        .set('Cookie', [`auth_token=${token}`])
        .send({ currentPassword: password })
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: expect.any(String),
      });

      // Verifica header Set-Cookie per revoca immediata sessione (Max-Age=0)
      const setCookieHeaders = response.headers['set-cookie'];
      expect(setCookieHeaders).toBeDefined();
      const authCookie = setCookieHeaders.find((c) => c.startsWith('auth_token='));
      expect(authCookie).toBeDefined();
      expect(authCookie).toMatch(/Max-Age=0/i);

      // Verifica DB: record utente anonimizzato
      const userDb = await query('SELECT * FROM users WHERE id = $1', [userId]);
      expect(userDb.rows.length).toBe(1);
      const u = userDb.rows[0];
      expect(u.status).toBe('deleted');
      expect(u.deleted_at).not.toBeNull();
      expect(u.email).toBe(`deleted_${userId}@deleted.local`);
      expect(u.nickname).toBe(`utente_eliminato_${userId.substring(0, 8)}`);
      expect(u.password_hash).toBeNull();
      expect(u.google_id).toBeNull();

      // Verifica DB: segnalazione mantenuta ma dissociata (author_user_id = NULL)
      const repDb = await query('SELECT author_user_id FROM reports WHERE id = $1', [reportId]);
      expect(repDb.rows[0].author_user_id).toBeNull();

      // Verifica DB: NoGoZone eliminate fisicamente
      const ngzDb = await query('SELECT * FROM no_go_zones WHERE user_id = $1', [userId]);
      expect(ngzDb.rows.length).toBe(0);
    });

    test('risponde 401 INVALID_CREDENTIALS se currentPassword non è corretta', async () => {
      const passwordHash = await bcrypt.hash('Corretta123!', 12);
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'mario.rossi@example.com', $1, 'citizen', 'active', 'local', 'it', 1)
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
        .delete('/api/user/account')
        .set('Cookie', [`auth_token=${token}`])
        .send({ currentPassword: 'PasswordErrata!' })
        .expect('Content-Type', /json/)
        .expect(401);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'INVALID_CREDENTIALS',
        }),
      });

      const userDb = await query('SELECT status FROM users WHERE id = $1', [userId]);
      expect(userDb.rows[0].status).toBe('active');
    });
  });

  describe('T19 - Cancellazione account cittadino Google SSO (AC-US03-07)', () => {
    test('esegue anonimizzazione e revoca cookie se confirmationText è "ELIMINA"', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, google_id, preferred_language, token_version)
         VALUES ('google_citizen', 'google.citizen@example.com', NULL, 'citizen', 'active', 'google', 'google-id-999', 'it', 1)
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
        .delete('/api/user/account')
        .set('Cookie', [`auth_token=${token}`])
        .send({ confirmationText: 'ELIMINA' })
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body.success).toBe(true);

      const userDb = await query('SELECT status, email, nickname, google_id FROM users WHERE id = $1', [userId]);
      expect(userDb.rows[0].status).toBe('deleted');
      expect(userDb.rows[0].email).toBe(`deleted_${userId}@deleted.local`);
      expect(userDb.rows[0].nickname).toBe(`utente_eliminato_${userId.substring(0, 8)}`);
      expect(userDb.rows[0].google_id).toBeNull();
    });

    test('risponde 400 VALIDATION_ERROR per account Google con confirmationText errato o mancante', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, google_id, preferred_language, token_version)
         VALUES ('google_citizen', 'google.citizen@example.com', NULL, 'citizen', 'active', 'google', 'google-id-999', 'it', 1)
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
        .delete('/api/user/account')
        .set('Cookie', [`auth_token=${token}`])
        .send({ confirmationText: 'elimina' })
        .expect('Content-Type', /json/)
        .expect(400);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      });

      const userDb = await query('SELECT status FROM users WHERE id = $1', [userId]);
      expect(userDb.rows[0].status).toBe('active');
    });
  });

  describe('T20 - Divieto cancellazione Operatore Comunale (AC-US03-06, AC-US03-07 / Scenario 11)', () => {
    test('risponde 403 OPERATION_NOT_ALLOWED per operatore comunale e lascia inalterato il record', async () => {
      const password = 'Operatore123!';
      const passwordHash = await bcrypt.hash(password, 12);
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
        .delete('/api/user/account')
        .set('Cookie', [`auth_token=${token}`])
        .send({ currentPassword: password })
        .expect('Content-Type', /json/)
        .expect(403);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'OPERATION_NOT_ALLOWED',
        }),
      });

      const userDb = await query('SELECT status, email, nickname FROM users WHERE id = $1', [userId]);
      expect(userDb.rows[0].status).toBe('active');
      expect(userDb.rows[0].email).toBe('operatore@comune.trento.it');
      expect(userDb.rows[0].nickname).toBe('operatore_tn');
    });
  });
});
