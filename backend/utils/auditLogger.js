import pool from '../config/db.js';

/**
 * Persists an administrative action in admin_audit_logs.
 * Can run inside an existing transaction connection or via the pool.
 */
export async function recordAdminAudit(
  { adminUserId = null, actionType, targetType, targetId = null, summary, details = null },
  dbClient = pool
) {
  try {
    await dbClient.query(
      `INSERT INTO admin_audit_logs (admin_user_id, action_type, target_type, target_id, summary, details_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        adminUserId,
        String(actionType || 'ADMIN_ACTION').slice(0, 60),
        String(targetType || 'system').slice(0, 40),
        targetId ? Number(targetId) : null,
        String(summary || '').slice(0, 255),
        details ? JSON.stringify(details) : null,
      ]
    );
  } catch (err) {
    console.warn('[ADMIN AUDIT LOG NOTICE]', err.message);
  }
}
