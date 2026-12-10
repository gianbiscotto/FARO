const defaultPool = require('../config/db');

class TokenRepository {
  constructor(pool = defaultPool) {
    this.pool = pool;
  }

  async createEmailVerificationToken({ userId, tokenHash, expiresAt }, db = this.pool) {
    const query = `
      INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
      VALUES ($1, $2, $3)
      RETURNING *;
    `;
    const res = await db.query(query, [userId, tokenHash, expiresAt]);
    return res.rows[0];
  }

  async findByTokenHash(tokenHash, db = this.pool) {
    const query = `
      SELECT * FROM email_verification_tokens
      WHERE token_hash = $1;
    `;
    const res = await db.query(query, [tokenHash]);
    return res.rows[0] || null;
  }

  async findValidToken(tokenHash, db = this.pool) {
    const query = `
      SELECT * FROM email_verification_tokens
      WHERE token_hash = $1
        AND consumed_at IS NULL
        AND expires_at > CURRENT_TIMESTAMP;
    `;
    const res = await db.query(query, [tokenHash]);
    return res.rows[0] || null;
  }

  async markTokenConsumed(tokenId, db = this.pool) {
    const query = `
      UPDATE email_verification_tokens
      SET consumed_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *;
    `;
    const res = await db.query(query, [tokenId]);
    return res.rows[0] || null;
  }

  async invalidatePendingTokensForUser(userId, db = this.pool) {
    const query = `
      UPDATE email_verification_tokens
      SET consumed_at = CURRENT_TIMESTAMP
      WHERE user_id = $1 AND consumed_at IS NULL
      RETURNING *;
    `;
    const res = await db.query(query, [userId]);
    return res.rows;
  }
}

module.exports = new TokenRepository();
module.exports.TokenRepository = TokenRepository;
