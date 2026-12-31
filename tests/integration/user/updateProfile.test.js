const request = require('supertest');
const app = require('../../../src/app');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const jwtService = require('../../../src/services/jwtService');

describe('Integrazione: PUT /api/user/profile', () => {
  beforeEach(async () => {
    await cleanDb();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  describe('T07 - Aggiornamento nickname e lingua (AC-US03-02, AC-US03-03 / Scenario 3)', () => {
    test('aggiorna nickname e lingua preferita a DB, aggiorna updated_at e risponde 200 OK', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'mario.rossi@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)
         RETURNING id, updated_at`
      );
      const user = userRes.rows[0];

      const token = jwtService.generateAuthToken({
        userId: user.id,
        role: 'citizen',
        status: 'active',
        tokenVersion: 1,
      });

      const response = await request(app)
        .put('/api/user/profile')
        .set('Cookie', [`auth_token=${token}`])
        .send({
          nickname: 'mario_trento',
          preferredLanguage: 'de',
        })
        .expect('Content-Type', /json/)
        .expect(200);

      expect(response.body).toEqual({
        success: true,
        message: expect.any(String),
        data: {
          user: expect.objectContaining({
            id: user.id,
            nickname: 'mario_trento',
            email: 'mario.rossi@example.com',
            preferredLanguage: 'de',
            updatedAt: expect.any(String),
          }),
        },
      });

      const dbRes = await query('SELECT nickname, preferred_language, updated_at FROM users WHERE id = $1', [user.id]);
      expect(dbRes.rows[0].nickname).toBe('mario_trento');
      expect(dbRes.rows[0].preferred_language).toBe('de');
      expect(new Date(dbRes.rows[0].updated_at).getTime()).toBeGreaterThanOrEqual(new Date(user.updated_at).getTime());
    });

    test('consente di aggiornare solo la lingua preferita mantenendo inalterato il nickname', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('chiara_tn', 'chiara@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)
         RETURNING id`
      );
      const user = userRes.rows[0];

      const token = jwtService.generateAuthToken({
        userId: user.id,
        role: 'citizen',
        status: 'active',
        tokenVersion: 1,
      });

      const response = await request(app)
        .put('/api/user/profile')
        .set('Cookie', [`auth_token=${token}`])
        .send({ preferredLanguage: 'en' })
        .expect(200);

      expect(response.body.data.user.preferredLanguage).toBe('en');
      expect(response.body.data.user.nickname).toBe('chiara_tn');
    });
  });

  describe('T08 - Collisione nickname duplicato (AC-US03-02 / Scenario 4)', () => {
    test('risponde 409 NICKNAME_ALREADY_EXISTS se il nickname appartiene a un altro utente (case-insensitive)', async () => {
      await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('Chiara_Rovereto', 'chiara.rovereto@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)`
      );

      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'mario.rossi@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)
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
        .put('/api/user/profile')
        .set('Cookie', [`auth_token=${token}`])
        .send({ nickname: 'chiara_rovereto' })
        .expect('Content-Type', /json/)
        .expect(409);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'NICKNAME_ALREADY_EXISTS',
        }),
      });

      // Il record su DB resta inalterato
      const dbRes = await query('SELECT nickname FROM users WHERE id = $1', [userId]);
      expect(dbRes.rows[0].nickname).toBe('mario_rossi');
    });

    test('non genera conflitto se l utente reinvia il proprio nickname attuale', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'mario.rossi@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)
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
        .put('/api/user/profile')
        .set('Cookie', [`auth_token=${token}`])
        .send({ nickname: 'mario_rossi', preferredLanguage: 'en' })
        .expect(200);

      expect(response.body.data.user.nickname).toBe('mario_rossi');
      expect(response.body.data.user.preferredLanguage).toBe('en');
    });
  });

  describe('T09 - Dati di aggiornamento non validi (AC-US03-02, AC-US03-03)', () => {
    test('risponde 400 VALIDATION_ERROR per formato nickname non valido o lingua non supportata', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'mario.rossi@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)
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
        .put('/api/user/profile')
        .set('Cookie', [`auth_token=${token}`])
        .send({ nickname: 'ab', preferredLanguage: 'invalid' })
        .expect('Content-Type', /json/)
        .expect(400);

      expect(response.body).toEqual({
        success: false,
        error: expect.objectContaining({
          code: 'VALIDATION_ERROR',
        }),
      });
    });

    test('risponde 400 VALIDATION_ERROR se il body è vuoto', async () => {
      const userRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('mario_rossi', 'mario.rossi@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)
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
        .put('/api/user/profile')
        .set('Cookie', [`auth_token=${token}`])
        .send({})
        .expect(400);

      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    test('isolamento IDOR: tentativi di passare id/userId di un altro utente nel body non modificano altri record', async () => {
      const victimRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('vittima_tn', 'vittima@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)
         RETURNING id`
      );
      const victimId = victimRes.rows[0].id;

      const attackerRes = await query(
        `INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, preferred_language, token_version)
         VALUES ('attaccante_tn', 'attaccante@example.com', '$2b$12$dummyhash123', 'citizen', 'active', 'local', 'it', 1)
         RETURNING id`
      );
      const attackerId = attackerRes.rows[0].id;

      const token = jwtService.generateAuthToken({
        userId: attackerId,
        role: 'citizen',
        status: 'active',
        tokenVersion: 1,
      });

      // L'attaccante prova a iniettare l'id della vittima
      await request(app)
        .put('/api/user/profile')
        .set('Cookie', [`auth_token=${token}`])
        .send({
          id: victimId,
          userId: victimId,
          nickname: 'hacked_nick',
          preferredLanguage: 'en',
        })
        .expect(200);

      // Il profilo della vittima deve rimanere intatto
      const victimDb = await query('SELECT nickname, preferred_language FROM users WHERE id = $1', [victimId]);
      expect(victimDb.rows[0].nickname).toBe('vittima_tn');
      expect(victimDb.rows[0].preferred_language).toBe('it');

      // Solo il profilo dell'attaccante è stato modificato
      const attackerDb = await query('SELECT nickname, preferred_language FROM users WHERE id = $1', [attackerId]);
      expect(attackerDb.rows[0].nickname).toBe('hacked_nick');
      expect(attackerDb.rows[0].preferred_language).toBe('en');
    });
  });
});
