const defaultPool = require('../config/db');

class UserRepository {
  constructor(pool = defaultPool) {
    this.pool = pool;
  }

  async createUser({
    nickname,
    email,
    passwordHash = null,
    role = 'citizen',
    status = 'pending_verification',
    authProvider = 'local',
    googleId = null,
    mustChangePassword = false,
  }, db = this.pool) {
    const query = `
      INSERT INTO users (nickname, email, password_hash, role, status, auth_provider, google_id, must_change_password)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *;
    `;
    const values = [nickname, email, passwordHash, role, status, authProvider, googleId, mustChangePassword];
    const res = await db.query(query, values);
    return res.rows[0];
  }

  async findByEmail(email, db = this.pool) {
    const query = `SELECT * FROM users WHERE LOWER(email) = LOWER($1);`;
    const res = await db.query(query, [email]);
    return res.rows[0] || null;
  }

  async findByNickname(nickname, db = this.pool) {
    const query = `SELECT * FROM users WHERE LOWER(nickname) = LOWER($1);`;
    const res = await db.query(query, [nickname]);
    return res.rows[0] || null;
  }

  async findById(id, db = this.pool) {
    const query = `SELECT * FROM users WHERE id = $1;`;
    const res = await db.query(query, [id]);
    return res.rows[0] || null;
  }

  async findByGoogleId(googleId, db = this.pool) {
    const query = `SELECT * FROM users WHERE google_id = $1;`;
    const res = await db.query(query, [googleId]);
    return res.rows[0] || null;
  }

  async updateStatus(id, status, db = this.pool) {
    const query = `
      UPDATE users
      SET status = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *;
    `;
    const res = await db.query(query, [status, id]);
    return res.rows[0] || null;
  }

  async linkGoogleAccount(id, googleId, db = this.pool) {
    const query = `
      UPDATE users
      SET google_id = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *;
    `;
    const res = await db.query(query, [googleId, id]);
    return res.rows[0] || null;
  }

  async promotePendingToGoogle(id, googleId, db = this.pool) {
    // Se db ha il metodo connect è un pool, altrimenti è un client
    const isPool = typeof db.connect === 'function';
    const client = isPool ? await db.connect() : db;

    try {
      if (isPool) await client.query('BEGIN');

      const query = `
        UPDATE users
        SET status = 'active',
            auth_provider = 'google',
            password_hash = NULL,
            google_id = $1,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
        RETURNING *;
      `;
      const res = await client.query(query, [googleId, id]);

      if (isPool) await client.query('COMMIT');
      return res.rows[0] || null;
    } catch (err) {
      if (isPool) await client.query('ROLLBACK');
      throw err;
    } finally {
      if (isPool) client.release();
    }
  }

  async updateLastLoginAndResetAttempts(userId, db = this.pool) {
    const query = `
      UPDATE users
      SET last_login_at = CURRENT_TIMESTAMP,
          failed_login_attempts = 0,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *;
    `;
    const res = await db.query(query, [userId]);
    return res.rows[0] || null;
  }

  async incrementFailedAttempts(userId, db = this.pool) {
    const query = `
      UPDATE users
      SET failed_login_attempts = failed_login_attempts + 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *;
    `;
    const res = await db.query(query, [userId]);
    return res.rows[0] || null;
  }

  async updatePasswordAndClearMustChange(userId, passwordHash, db = this.pool) {
    const query = `
      UPDATE users
      SET password_hash = $1,
          must_change_password = FALSE,
          password_changed_at = CURRENT_TIMESTAMP,
          token_version = token_version + 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *;
    `;
    const res = await db.query(query, [passwordHash, userId]);
    return res.rows[0] || null;
  }

  async incrementTokenVersion(userId, db = this.pool) {
    const query = `
      UPDATE users
      SET token_version = token_version + 1,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *;
    `;
    const res = await db.query(query, [userId]);
    return res.rows[0] || null;
  }

  async findByIdWithTokenVersion(userId, db = this.pool) {
    const query = `
      SELECT id, nickname, email, role, status, auth_provider, preferred_language, must_change_password, token_version, created_at, updated_at
      FROM users
      WHERE id = $1;
    `;
    const res = await db.query(query, [userId]);
    return res.rows[0] || null;
  }

  async updateProfile(userId, { nickname, preferredLanguage }, db = this.pool) {
    const updates = [];
    const values = [userId];
    let idx = 2;

    if (nickname !== undefined) {
      updates.push(`nickname = $${idx++}`);
      values.push(nickname);
    }
    if (preferredLanguage !== undefined) {
      updates.push(`preferred_language = $${idx++}`);
      values.push(preferredLanguage);
    }

    updates.push('updated_at = CURRENT_TIMESTAMP');

    const query = `
      UPDATE users
      SET ${updates.join(', ')}
      WHERE id = $1
      RETURNING *;
    `;
    const res = await db.query(query, values);
    return res.rows[0] || null;
  }

  async findByNicknameCaseInsensitive(nickname, excludeUserId = null, db = this.pool) {
    let query = `SELECT * FROM users WHERE LOWER(nickname) = LOWER($1)`;
    const values = [nickname];
    if (excludeUserId) {
      query += ` AND id != $2`;
      values.push(excludeUserId);
    }
    query += `;`;
    const res = await db.query(query, values);
    return res.rows[0] || null;
  }

  async findByEmailCaseInsensitive(email, excludeUserId = null, db = this.pool) {
    let query = `SELECT * FROM users WHERE LOWER(email) = LOWER($1)`;
    const values = [email];
    if (excludeUserId) {
      query += ` AND id != $2`;
      values.push(excludeUserId);
    }
    query += `;`;
    const res = await db.query(query, values);
    return res.rows[0] || null;
  }

  async updateEmail(userId, newEmail, db = this.pool) {
    const query = `
      UPDATE users
      SET email = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *;
    `;
    const res = await db.query(query, [newEmail, userId]);
    return res.rows[0] || null;
  }

  async softDeleteAndAnonymize(userId, { email, nickname }, db = this.pool) {
    const isPool = typeof db.connect === 'function';
    const client = isPool ? await db.connect() : db;

    try {
      if (isPool) await client.query('BEGIN');

      const userUpdateQuery = `
        UPDATE users
        SET status = 'deleted',
            email = $1,
            nickname = $2,
            password_hash = NULL,
            google_id = NULL,
            deleted_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $3
        RETURNING *;
      `;
      const res = await client.query(userUpdateQuery, [email, nickname, userId]);

      // Dissociazione segnalazioni (solo se la tabella reports esiste)
      const checkReports = await client.query("SELECT to_regclass('public.reports') AS tbl;");
      if (checkReports.rows[0].tbl) {
        await client.query('UPDATE reports SET author_user_id = NULL WHERE author_user_id = $1;', [userId]);
      }

      // Rimozione NoGoZone (solo se la tabella no_go_zones esiste)
      const checkNoGoZones = await client.query("SELECT to_regclass('public.no_go_zones') AS tbl;");
      if (checkNoGoZones.rows[0].tbl) {
        await client.query('DELETE FROM no_go_zones WHERE user_id = $1;', [userId]);
      }

      if (isPool) await client.query('COMMIT');
      return res.rows[0] || null;
    } catch (err) {
      if (isPool) await client.query('ROLLBACK');
      throw err;
    } finally {
      if (isPool) client.release();
    }
  }
}

module.exports = new UserRepository();
module.exports.UserRepository = UserRepository;
