const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const jwtService = require('../../../src/services/jwtService');

describe('Integrazione: GET /api/auth/me', () => {
  beforeEach(async () => {
    await cleanDb();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T11 - Introspezione sessione (AC-US02-07 / Scenario 8)', () => {
    test('restituisce 200 OK e DTO utente minimizzato per sessione valida', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, token_version)
         VALUES ('mario_rossi', 'mario.rossi@example.com', '$2b$12$dummyhashdummyhashdummyhash123', 'citizen', 'active', 'local', 1)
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
        .get('/api/auth/me')
        .set('Cookie', [`auth_token=${token}`])
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: {
          user: {
            id: userId,
            nickname: 'mario_rossi',
            email: 'mario.rossi@example.com',
            role: 'citizen',
            status: 'active',
            authProvider: 'local',
          },
        },
      });

      // Assenza esplicita di campi sensibili (RNF5)
      expect(response.body.data.user.password_hash).toBeUndefined();
      expect(response.body.data.user.passwordHash).toBeUndefined();
      expect(response.body.data.user.token_version).toBeUndefined();
      expect(response.body.data.user.google_id).toBeUndefined();
    });

    test('restituisce 401 UNAUTHORIZED se il cookie di sessione è assente', async () => {
      const response = await request(app)
        .get('/api/auth/me')
        .expect(401);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'UNAUTHORIZED',
        }),
      });
    });

    test('restituisce 401 UNAUTHORIZED se il token fa riferimento a una token_version revocata', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, token_version)
         VALUES ('mario_rossi', 'mario.rossi@example.com', '$2b$12$dummyhashdummyhashdummyhash123', 'citizen', 'active', 'local', 2)
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      // Token emesso per tokenVersion precedente (1)
      const oldToken = jwtService.generateAuthToken({
        userId,
        role: 'citizen',
        status: 'active',
        tokenVersion: 1,
      });

      const response = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`auth_token=${oldToken}`])
        .expect(401);

      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    test('restituisce 403 PASSWORD_CHANGE_REQUIRED se il token ha scope provvisorio password_change', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, token_version, must_change_password)
         VALUES ('operatore_tn', 'operatore@comune.trento.it', '$2b$12$dummyhashdummyhashdummyhash123', 'operator', 'active', 'local', 1, true)
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      const tempToken = jwtService.generateTemporaryChangePasswordToken({
        userId,
        role: 'operator',
        tokenVersion: 1,
      });

      const response = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`auth_token=${tempToken}`])
        .expect(403);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'PASSWORD_CHANGE_REQUIRED',
        }),
      });
    });
  });
});
