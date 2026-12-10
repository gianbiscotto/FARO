const defaultPool = require('../config/db');

class AuditLogRepository {
  constructor(pool = defaultPool) {
    this.pool = pool;
  }

  async createAuditLog({
    userId = null,
    email,
    eventType,
    ipAddress,
    userAgent = null,
  }, db = this.pool) {
    const query = `
      INSERT INTO auth_audit_logs (user_id, email, event_type, ip_address, user_agent)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *;
    `;
    const values = [userId, email, eventType, ipAddress, userAgent];
    const res = await db.query(query, values);
    return res.rows[0];
  }
}

module.exports = new AuditLogRepository();
module.exports.AuditLogRepository = AuditLogRepository;
