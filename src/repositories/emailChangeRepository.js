const defaultPool = require('../config/db');

class EmailChangeRepository {
  constructor(pool = defaultPool) {
    this.pool = pool;
  }

  async createRequest({ userId, newEmail, tokenHash, expiresAt }, db = this.pool) {
    const query = `
      INSERT INTO email_change_requests (user_id, new_email, token_hash, expires_at)
      VALUES ($1, $2, $3, $4)
      RETURNING *;
    `;
    const res = await db.query(query, [userId, newEmail, tokenHash, expiresAt]);
    return res.rows[0];
  }

  async findByTokenHash(tokenHash, db = this.pool) {
    const query = `
      SELECT * FROM email_change_requests
      WHERE token_hash = $1;
    `;
    const res = await db.query(query, [tokenHash]);
    return res.rows[0] || null;
  }

  async findValidByTokenHash(tokenHash, db = this.pool) {
    const query = `
      SELECT * FROM email_change_requests
      WHERE token_hash = $1
        AND consumed_at IS NULL
        AND expires_at > CURRENT_TIMESTAMP;
    `;
    const res = await db.query(query, [tokenHash]);
    return res.rows[0] || null;
  }

  async markConsumed(requestId, db = this.pool) {
    const query = `
      UPDATE email_change_requests
      SET consumed_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *;
    `;
    const res = await db.query(query, [requestId]);
    return res.rows[0] || null;
  }

  async invalidatePendingRequestsForUser(userId, db = this.pool) {
    const query = `
      UPDATE email_change_requests
      SET consumed_at = CURRENT_TIMESTAMP
      WHERE user_id = $1 AND consumed_at IS NULL
      RETURNING *;
    `;
    const res = await db.query(query, [userId]);
    return res.rows;
  }
}

module.exports = new EmailChangeRepository();
module.exports.EmailChangeRepository = EmailChangeRepository;
