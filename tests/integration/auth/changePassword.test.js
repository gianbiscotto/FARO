const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const { hashPassword, verifyPassword } = require('../../../src/services/passwordService');
const jwtService = require('../../../src/services/jwtService');

describe('Integrazione: POST /api/auth/change-password', () => {
  beforeEach(async () => {
    await cleanDb();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T09 - Cambio password obbligatorio operatore (AC-US02-05 / Scenario 5)', () => {
    test('aggiorna password, azzera must_change_password, incrementa token_version ed emette cookie definitivo', async () => {
      const currentPassword = 'TempP@ss2026!';
      const initialHash = await hashPassword(currentPassword);

      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, must_change_password, token_version)
         VALUES ('operatore_tn', 'operatore@comune.trento.it', $1, 'operator', 'active', 'local', true, 1)
         RETURNING id`,
        [initialHash]
      );
      const userId = userRes.rows[0].id;

      // Token temporaneo con scope password_change
      const tempToken = jwtService.generateTemporaryChangePasswordToken({
        userId,
        role: 'operator',
        tokenVersion: 1,
      });

      const newPassword = 'DefinitivaSicura123#Comune';

      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Cookie', [`auth_token=${tempToken}`])
        .send({
          currentPassword,
          newPassword,
        })
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: expect.stringMatching(/aggiornata con successo/i),
      });

      // Nuovo cookie auth_token definitivo (24h)
      const cookies = response.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const authCookie = cookies.find((c) => c.startsWith('auth_token='));
      expect(authCookie).toBeDefined();
      expect(authCookie).toContain('Max-Age=86400');

      // Verifica su DB
      const updatedUserRes = await query('SELECT * FROM users WHERE id = $1', [userId]);
      const updatedUser = updatedUserRes.rows[0];
      expect(updatedUser.must_change_password).toBe(false);
      expect(updatedUser.token_version).toBe(2);
      expect(updatedUser.password_changed_at).not.toBeNull();

      const isNewHashValid = await verifyPassword(newPassword, updatedUser.password_hash);
      expect(isNewHashValid).toBe(true);
    });

    test('rigetta con 401 INVALID_CREDENTIALS se currentPassword non è corretta', async () => {
      const currentPassword = 'TempP@ss2026!';
      const initialHash = await hashPassword(currentPassword);

      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, must_change_password, token_version)
         VALUES ('operatore_tn', 'operatore@comune.trento.it', $1, 'operator', 'active', 'local', true, 1)
         RETURNING id`,
        [initialHash]
      );
      const userId = userRes.rows[0].id;

      const tempToken = jwtService.generateTemporaryChangePasswordToken({
        userId,
        role: 'operator',
        tokenVersion: 1,
      });

      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Cookie', [`auth_token=${tempToken}`])
        .send({
          currentPassword: 'PasswordSbagliata1!',
          newPassword: 'NuovaPasswordSicura2026!',
        })
        .expect(401);

      expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    test('rigetta con 400 VALIDATION_ERROR se newPassword coincide con currentPassword', async () => {
      const currentPassword = 'TempP@ss2026!';
      const initialHash = await hashPassword(currentPassword);

      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, must_change_password, token_version)
         VALUES ('operatore_tn', 'operatore@comune.trento.it', $1, 'operator', 'active', 'local', true, 1)
         RETURNING id`,
        [initialHash]
      );
      const userId = userRes.rows[0].id;

      const tempToken = jwtService.generateTemporaryChangePasswordToken({
        userId,
        role: 'operator',
        tokenVersion: 1,
      });

      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Cookie', [`auth_token=${tempToken}`])
        .send({
          currentPassword,
          newPassword: currentPassword,
        })
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
