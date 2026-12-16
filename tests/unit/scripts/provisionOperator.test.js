const {
  generateTemporaryPassword,
  provisionOperator,
  parseArgs,
} = require('../../../scripts/provisionOperator');
const { cleanDb, closeDb, query } = require('../../helpers/testDb');
const { verifyPassword } = require('../../../src/services/passwordService');

describe('T15 - Script CLI Provisioning Operatore (AC-EPIC-AUTH-05)', () => {
  beforeEach(async () => {
    await cleanDb();
  });

  afterAll(async () => {
    await cleanDb();
    await closeDb();
  });

  test('generateTemporaryPassword genera password conforme ai vincoli di sicurezza (>=16 char, maiusc, minusc, num, simbolo)', () => {
    const pwd = generateTemporaryPassword(16);
    expect(typeof pwd).toBe('string');
    expect(pwd.length).toBeGreaterThanOrEqual(16);
    expect(/[A-Z]/.test(pwd)).toBe(true);
    expect(/[a-z]/.test(pwd)).toBe(true);
    expect(/[0-9]/.test(pwd)).toBe(true);
    expect(/[!@#$%^&*()_\+\-=\[\]{}|;:,.<>?]/.test(pwd)).toBe(true);
  });

  test('parseArgs estrae correttamente --email e --nickname con sintassi = o spazio', () => {
    const args1 = ['--email=operatore@comune.trento.it', '--nickname=operatore_tn'];
    expect(parseArgs(args1)).toEqual({
      email: 'operatore@comune.trento.it',
      nickname: 'operatore_tn',
    });

    const args2 = ['--email', 'operatore2@comune.trento.it', '--nickname', 'operatore_tn2'];
    expect(parseArgs(args2)).toEqual({
      email: 'operatore2@comune.trento.it',
      nickname: 'operatore_tn2',
    });
  });

  test('provisionOperator crea operatore active con must_change_password=true e password temporanea crittografata', async () => {
    const email = 'operatore.ufficiale@comune.trento.it';
    const nickname = 'operatore_ufficiale';

    const result = await provisionOperator({ email, nickname });

    expect(result).toBeDefined();
    expect(result.user).toBeDefined();
    expect(result.user.email).toBe(email);
    expect(result.user.nickname).toBe(nickname);
    expect(result.user.role).toBe('operator');
    expect(result.user.status).toBe('active');
    expect(result.user.must_change_password).toBe(true);
    expect(typeof result.plainPassword).toBe('string');

    // Verifica su database
    const dbRes = await query('SELECT * FROM users WHERE email = $1', [email]);
    expect(dbRes.rows.length).toBe(1);
    const dbUser = dbRes.rows[0];
    expect(dbUser.role).toBe('operator');
    expect(dbUser.status).toBe('active');
    expect(dbUser.must_change_password).toBe(true);

    const isMatch = await verifyPassword(result.plainPassword, dbUser.password_hash);
    expect(isMatch).toBe(true);
  });

  test('provisionOperator rifiuta email o nickname già esistenti', async () => {
    const email = 'duplicato@comune.trento.it';
    const nickname = 'operatore_dup';

    await provisionOperator({ email, nickname });

    // Tentativo con stessa email
    await expect(
      provisionOperator({ email, nickname: 'altro_nick' })
    ).rejects.toThrow(/già registrata/i);

    // Tentativo con stesso nickname
    await expect(
      provisionOperator({ email: 'altra.email@comune.trento.it', nickname })
    ).rejects.toThrow(/già registrato/i);
  });

  test('provisionOperator rifiuta email o nickname non validi sintatticamente', async () => {
    await expect(
      provisionOperator({ email: 'formato-errato', nickname: 'op_valido' })
    ).rejects.toThrow(/email non valido/i);

    await expect(
      provisionOperator({ email: 'valido@comune.trento.it', nickname: 'inv!@#' })
    ).rejects.toThrow(/nickname non valido/i);
  });
});
