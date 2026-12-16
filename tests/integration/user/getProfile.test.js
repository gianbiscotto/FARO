const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const jwtService = require('../../../src/services/jwtService');

describe('Integrazione: GET /api/user/profile', () => {
  beforeEach(async () => {
    await cleanDb();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T05 - Consultazione profilo utente autenticato (AC-US03-01 / Scenario 1)', () => {
    test('risponde 200 OK con DTO sicuro e non espone campi sensibili o riservati', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'mario.rossi@example.com', '$2b$12$dummyhashdummyhashdummyhash123', 'citizen', 'active', 'local', 'it', 1)
         RETURNING id, created_at, updated_at`
      );
      const user = userRes.rows[0];

      const token = jwtService.generateAuthToken({
        userId: user.id,
        role: 'citizen',
        status: 'active',
        tokenVersion: 1,
      });

      const response = await request(app)
        .get('/api/user/profile')
        .set('Cookie', [`auth_token=${token}`])
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        data: {
          user: {
            id: user.id,
            nickname: 'mario_rossi',
            email: 'mario.rossi@example.com',
            role: 'citizen',
            authProvider: 'local',
            preferredLanguage: 'it',
            createdAt: expect.any(String),
            updatedAt: expect.any(String),
          },
        },
      });

      // RNF5: Assoluta assenza di campi interni o riservati
      expect(response.body.data.user.password_hash).toBeUndefined();
      expect(response.body.data.user.passwordHash).toBeUndefined();
      expect(response.body.data.user.token_version).toBeUndefined();
      expect(response.body.data.user.google_id).toBeUndefined();
      expect(response.body.data.user.googleId).toBeUndefined();
      expect(response.body.data.user.deleted_at).toBeUndefined();
    });
  });

  describe('T06 - Mancata autenticazione o stato non valido (AC-US03-01 / Scenario 2)', () => {
    test('risponde 401 UNAUTHORIZED se il cookie di sessione è assente', async () => {
      const response = await request(app)
        .get('/api/user/profile')
        .expect('Content-Type', /json/)
        .expect(401);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'UNAUTHORIZED',
        }),
      });
    });

    test('risponde 401 UNAUTHORIZED se il token JWT è scaduto o non valido', async () => {
      const response = await request(app)
        .get('/api/user/profile')
        .set('Cookie', ['auth_token=invalid.jwt.token'])
        .expect(401);

      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    test('risponde 401 UNAUTHORIZED se il token fa riferimento a una token_version revocata', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, token_version)
         VALUES ('mario_rossi', 'mario.rossi@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 2)
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      const oldToken = jwtService.generateAuthToken({
        userId,
        role: 'citizen',
        status: 'active',
        tokenVersion: 1,
      });

      const response = await request(app)
        .get('/api/user/profile')
        .set('Cookie', [`auth_token=${oldToken}`])
        .expect(401);

      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    test('risponde 403 FORBIDDEN se l account è in stato non active', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, token_version)
         VALUES ('mario_suspended', 'mario.suspended@example.com', '$2b$12$dummyhash123', 'citizen', 'suspended', 'local', 1)
         RETURNING id`
      );
      const userId = userRes.rows[0].id;

      const token = jwtService.generateAuthToken({
        userId,
        role: 'citizen',
        status: 'suspended',
        tokenVersion: 1,
      });

      const response = await request(app)
        .get('/api/user/profile')
        .set('Cookie', [`auth_token=${token}`])
        .expect(403);

      expect(response.body.error.code).toBe('FORBIDDEN');
    });
  });
});
