import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';

function signUserToken(user) {
  const secret = process.env.JWT_SECRET || 'kle_tech_bus_booking_secret_key_sprint_1_2026';
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      full_name: user.full_name,
    },
    secret,
    { expiresIn }
  );
}

async function fetchRoleProfile(user) {
  if (user.role === 'student') {
    const [profiles] = await pool.query(
      `SELECT sp.id, sp.usn, sp.department, sp.semester, sp.gender, sp.default_pickup_stop_id,
              sp.record_status, s.stop_name as default_pickup_stop, s.landmark as default_pickup_landmark
       FROM student_profiles sp
       LEFT JOIN stops s ON sp.default_pickup_stop_id = s.id
       WHERE sp.user_id = ?`,
      [user.id]
    );
    return profiles.length > 0 ? profiles[0] : null;
  }

  if (user.role === 'driver') {
    const [profiles] = await pool.query(
      `SELECT d.id as driver_id, d.driver_code, d.license_number, d.contact_number,
              d.experience_years, d.status, d.is_active,
              d.assigned_route_id, d.assigned_bus_id,
              r.route_code as assigned_route_code, r.route_name as assigned_route_name,
              b.bus_number as assigned_bus_number
       FROM drivers d
       LEFT JOIN routes r ON d.assigned_route_id = r.id
       LEFT JOIN buses b ON d.assigned_bus_id = b.id
       WHERE d.user_id = ?`,
      [user.id]
    );
    return profiles.length > 0 ? profiles[0] : null;
  }

  return null;
}

export async function login(req, res) {
  try {
    const identifier = req.body.identifier || req.body.email;
    const password = req.body.password;

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Identifier (Email or SRN) and password are required.',
      });
    }

    // Try finding user by email first
    let [users] = await pool.query(
      'SELECT id, email, password_hash, full_name, phone, role, account_status, must_change_password FROM users WHERE LOWER(email) = ?',
      [identifier.trim().toLowerCase()]
    );

    // If not found by email, check if identifier is a student SRN/USN or driver_code (e.g. DRV-01)
    if (users.length === 0) {
      const normalizedId = identifier.trim().toUpperCase();
      const [studentRows] = await pool.query(
        `SELECT u.id, u.email, u.password_hash, u.full_name, u.phone, u.role, u.account_status, u.must_change_password
         FROM users u
         JOIN student_profiles sp ON u.id = sp.user_id
         WHERE sp.usn = ?`,
        [normalizedId]
      );
      if (studentRows.length > 0) {
        users = studentRows;
      } else {
        const [driverRows] = await pool.query(
          `SELECT u.id, u.email, u.password_hash, u.full_name, u.phone, u.role, u.account_status, u.must_change_password
           FROM users u
           JOIN drivers d ON u.id = d.user_id
           WHERE UPPER(d.driver_code) = ?`,
          [normalizedId]
        );
        if (driverRows.length > 0) {
          users = driverRows;
        }
      }
    }

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. User not found.',
      });
    }

    const user = users[0];

    if (user.account_status === 'inactive') {
      return res.status(403).json({
        success: false,
        message: 'Your account is currently inactive. Please contact the Transport Office.',
      });
    }

    if (user.role === 'driver') {
      const [dRows] = await pool.query('SELECT is_active FROM drivers WHERE user_id = ?', [user.id]);
      if (dRows.length > 0 && !Boolean(dRows[0].is_active)) {
        return res.status(403).json({
          success: false,
          message: 'Your driver profile is currently deactivated. Please contact the Transport Office.',
        });
      }
    }

    if (
      user.account_status === 'pending_setup' ||
      (typeof user.password_hash === 'string' && user.password_hash.startsWith('!PENDING_SETUP_'))
    ) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SETUP_REQUIRED',
        role: user.role,
        message:
          user.role === 'driver'
            ? 'First-time login requires setting up your personal password using your Driver Code (e.g. DRV-01) and University Email ID.'
            : 'First-time login requires setting up your personal password using your SRN and College Email ID.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials. Incorrect password.',
      });
    }

    const profileData = await fetchRoleProfile(user);
    const token = signUserToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        account_status: user.account_status || 'active',
        profile: profileData,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during authentication.',
    });
  }
}

/**
 * Secure first-login password setup or admin-issued token reset (Students & Drivers).
 * Requires matching SRN / Driver Code + University Email ID (for pending_setup accounts)
 * or a valid one-time setup token issued by an Administrator.
 */
export async function firstLoginSetup(req, res) {
  try {
    const { identifier, srn, driver_code, email, new_password, setup_token } = req.body;
    const idCode = (identifier || srn || driver_code || '').trim().toUpperCase();
    const emailLower = (email || '').trim().toLowerCase();

    if (!new_password || new_password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Please choose a strong password with at least 8 characters.',
      });
    }

    if (!idCode || !emailLower) {
      return res.status(400).json({
        success: false,
        message: 'Both SRN / Driver Code and University Email ID are required to verify your identity.',
      });
    }

    let [rows] = await pool.query(
      `SELECT u.id, u.email, u.full_name, u.role, u.account_status, u.must_change_password,
              u.password_reset_token_hash, u.password_reset_expires,
              sp.usn AS id_code
       FROM users u
       JOIN student_profiles sp ON u.id = sp.user_id
       WHERE sp.usn = ? AND LOWER(u.email) = ?`,
      [idCode, emailLower]
    );

    if (rows.length === 0) {
      [rows] = await pool.query(
        `SELECT u.id, u.email, u.full_name, u.role, u.account_status, u.must_change_password,
                u.password_reset_token_hash, u.password_reset_expires,
                d.driver_code AS id_code, d.is_active AS driver_is_active
         FROM users u
         JOIN drivers d ON u.id = d.user_id
         WHERE UPPER(d.driver_code) = ? AND LOWER(u.email) = ?`,
        [idCode, emailLower]
      );
    }

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No student or driver record matched the provided SRN / Driver Code and University Email ID.',
      });
    }

    const user = rows[0];

    if (user.account_status === 'inactive' || (user.role === 'driver' && (user.driver_is_active === 0 || user.driver_is_active === false))) {
      return res.status(403).json({
        success: false,
        message: 'Your account is inactive. Contact Campus Transport Administration.',
      });
    }

    // Verify authorization: either pending_setup first login, or valid one-time admin reset token
    let authorized = false;
    if (user.account_status === 'pending_setup' && Boolean(user.must_change_password)) {
      authorized = true;
    } else if (setup_token && user.password_reset_token_hash) {
      const providedHash = crypto.createHash('sha256').update(String(setup_token).trim()).digest('hex');
      const notExpired = !user.password_reset_expires || new Date(user.password_reset_expires).getTime() > Date.now();
      if (providedHash === user.password_reset_token_hash && notExpired) {
        authorized = true;
      } else {
        return res.status(403).json({
          success: false,
          message: 'Invalid or expired setup token. Please request a new token from Admin.',
        });
      }
    }

    if (!authorized) {
      return res.status(403).json({
        success: false,
        message: 'This account is already activated. Use Sign In, or request a password reset token from Admin.',
      });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(new_password, salt);

    await pool.query(
      `UPDATE users
       SET password_hash = ?,
           account_status = 'active',
           must_change_password = FALSE,
           password_reset_token_hash = NULL,
           password_reset_expires = NULL
       WHERE id = ?`,
      [passwordHash, user.id]
    );

    const profileData = await fetchRoleProfile(user);
    const token = signUserToken(user);

    return res.status(200).json({
      success: true,
      message: 'Password configured successfully. Welcome to the KLE Tech Bus Portal!',
      token,
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        account_status: 'active',
        profile: profileData,
      },
    });
  } catch (error) {
    console.error('firstLoginSetup error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to complete first-login password setup.',
    });
  }
}

export async function getMe(req, res) {
  try {
    const userId = req.user.id;

    const [users] = await pool.query(
      'SELECT id, email, full_name, role, account_status, created_at FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const user = users[0];
    const profileData = await fetchRoleProfile(user);

    return res.status(200).json({
      success: true,
      user: {
        ...user,
        profile: profileData,
      },
    });
  } catch (error) {
    console.error('getMe error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve user profile.',
    });
  }
}
