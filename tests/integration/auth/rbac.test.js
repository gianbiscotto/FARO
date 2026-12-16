const request = require('supertest');
const express = require('express');
const cookieParser = require('cookie-parser');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const jwtService = require('../../../src/services/jwtService');
const authenticateMiddleware = require('../../../src/middlewares/authenticateMiddleware');
const { requireRole } = require('../../../src/middlewares/rbacMiddleware');

describe('Integrazione: Controllo accessi basato sui ruoli RBAC (AC-US02-07 / Scenario 9)', () => {
  let testApp;

  beforeAll(() => {
    testApp = express();
    testApp.use(express.json());
    testApp.use(cookieParser());

    // Route protetta di test riservata solo agli operatori
    testApp.get(
      '/api/test/operator-only',
      authenticateMiddleware,
      requireRole('operator'),
      (req, res) => {
        res.status(200).json({ success: true, message: 'Accesso operatore autorizzato' });
      }
    );
  });

  beforeEach(async () => {
    await cleanDb();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T12 - Isolamento ruoli applicativi', () => {
    test('cittadino autenticato che tenta di accedere a endpoint operatore riceve 403 FORBIDDEN_INSUFFICIENT_PERMISSIONS', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, token_version)
         VALUES ('cittadino1', 'cittadino@example.com', '$2b$12$dummyhashdummyhashdummyhash123', 'citizen', 'active', 'local', 1)
         RETURNING id`
      );
      const citizenId = userRes.rows[0].id;

      const citizenToken = jwtService.generateAuthToken({
        userId: citizenId,
        role: 'citizen',
        status: 'active',
        tokenVersion: 1,
      });

      const response = await request(testApp)
        .get('/api/test/operator-only')
        .set('Cookie', [`auth_token=${citizenToken}`])
        .expect(403);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'FORBIDDEN_INSUFFICIENT_PERMISSIONS',
        }),
      });
    });

    test('operatore autenticato con pieni poteri accede con successo (200 OK)', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, token_version, must_change_password)
         VALUES ('operatore1', 'operatore@comune.trento.it', '$2b$12$dummyhashdummyhashdummyhash123', 'operator', 'active', 'local', 1, false)
         RETURNING id`
      );
      const operatorId = userRes.rows[0].id;

      const operatorToken = jwtService.generateAuthToken({
        userId: operatorId,
        role: 'operator',
        status: 'active',
        tokenVersion: 1,
      });

      const response = await request(testApp)
        .get('/api/test/operator-only')
        .set('Cookie', [`auth_token=${operatorToken}`])
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: 'Accesso operatore autorizzato',
      });
    });
  });
});
