const crypto = require('crypto');
const defaultUserRepo = require('../src/repositories/userRepository');
const { hashPassword } = require('../src/services/passwordService');
const defaultPool = require('../src/config/db');

const EMAIL_REGEX = /^(?!\.)(?!.*\.\.)([A-Za-z0-9_'+\-\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
const NICKNAME_REGEX = /^[a-zA-Z0-9_-]{3,30}$/;
const SPECIAL_CHARS = '!@#$%^&*()_+-=[]{}|;:,.<>?';

/**
 * Genera una password temporanea crittograficamente sicura conforme ai criteri di complessità.
 * Min 16 caratteri: almeno una maiuscola, una minuscola, un numero e un simbolo speciale.
 * @returns {string}
 */
function generateTemporaryPassword(length = 16) {
  const uppers = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowers = 'abcdefghijklmnopqrstuvwxyz';
  const digits = '0123456789';
  const all = uppers + lowers + digits + SPECIAL_CHARS;

  // Garantisce almeno un carattere per categoria
  const chars = [
    uppers[crypto.randomInt(0, uppers.length)],
    lowers[crypto.randomInt(0, lowers.length)],
    digits[crypto.randomInt(0, digits.length)],
    SPECIAL_CHARS[crypto.randomInt(0, SPECIAL_CHARS.length)],
  ];

  while (chars.length < length) {
    chars.push(all[crypto.randomInt(0, all.length)]);
  }

  // Fisher-Yates shuffle crittografico
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}

/**
 * Esegue il provisioning di un nuovo account Operatore Comunale.
 * @param {object} params
 * @param {string} params.email
 * @param {string} params.nickname
 * @param {object} [options]
 * @param {object} [options.userRepository]
 * @returns {Promise<{ user: object, plainPassword: string }>}
 */
async function provisionOperator(
  { email, nickname },
  { userRepository = defaultUserRepo } = {}
) {
  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email)) {
    throw new Error('Indirizzo email non valido o mancante.');
  }

  if (!nickname || typeof nickname !== 'string' || !NICKNAME_REGEX.test(nickname)) {
    throw new Error('Nickname non valido: deve contenere tra 3 e 30 caratteri alfanumerici, trattini o underscore.');
  }

  const existingEmail = await userRepository.findByEmail(email);
  if (existingEmail) {
    throw new Error(`Email "${email}" già registrata.`);
  }

  const existingNickname = await userRepository.findByNickname(nickname);
  if (existingNickname) {
    throw new Error(`Nickname "${nickname}" già registrato.`);
  }

  const plainPassword = generateTemporaryPassword(16);
  const passwordHash = await hashPassword(plainPassword);

  const user = await userRepository.createUser({
    nickname,
    email,
    passwordHash,
    role: 'operator',
    status: 'active',
    authProvider: 'local',
    mustChangePassword: true,
  });

  return { user, plainPassword };
}

/**
 * Parsing argomenti CLI (--email <email> --nickname <nickname> o --email=... --nickname=...)
 */
function parseArgs(args = process.argv.slice(2)) {
  const parsed = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--email=')) {
      parsed.email = arg.split('=')[1];
    } else if (arg === '--email' && i + 1 < args.length) {
      parsed.email = args[++i];
    } else if (arg.startsWith('--nickname=')) {
      parsed.nickname = arg.split('=')[1];
    } else if (arg === '--nickname' && i + 1 < args.length) {
      parsed.nickname = args[++i];
    }
  }
  return parsed;
}

if (require.main === module) {
  const { email, nickname } = parseArgs();

  if (!email || !nickname) {
    console.error('Uso: npm run db:provision:operator -- --email=<email> --nickname=<nickname>');
    console.error('Esempio: npm run db:provision:operator -- --email=operatore@comune.trento.it --nickname=operatore_tn');
    process.exit(1);
  }

  provisionOperator({ email, nickname })
    .then(({ user, plainPassword }) => {
      console.log('Operatore comunale creato con successo:');
      console.log(`  ID:                         ${user.id}`);
      console.log(`  Nickname:                   ${user.nickname}`);
      console.log(`  Email:                      ${user.email}`);
      console.log(`  Ruolo:                      ${user.role}`);
      console.log(`  Stato:                      ${user.status}`);
      console.log(`  Must Change Password:       ${user.must_change_password}`);
      console.log(`  Password temporanea:        ${plainPassword}`);
      console.log('\nComunica la password temporanea all’operatore. Al primo accesso dovrà impostare una nuova password.');
      return defaultPool.end();
    })
    .catch((err) => {
      console.error('Errore durante il provisioning dell’operatore:', err.message);
      defaultPool.end().finally(() => process.exit(1));
    });
}

module.exports = {
  generateTemporaryPassword,
  provisionOperator,
  parseArgs,
};
