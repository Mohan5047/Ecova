import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, withTransaction } from '../config/db';
import { env } from '../config/env';
import { AuthRequest, SafeUser, User } from '../types';

export const authController = {
  /**
   * Register a new Citizen account
   */
  async register(req: Request, res: Response): Promise<void> {
    try {
      const regSetting = await query<{ value: boolean }>(
        `SELECT value FROM system_settings WHERE key = 'allow_public_registration'`
      ).catch(() => ({ rows: [] as { value: boolean }[] }));

      if (regSetting.rows.length > 0 && regSetting.rows[0].value === false) {
        res.status(403).json({
          success: false,
          message: 'Public citizen registration is temporarily paused by system administrators.',
        });
        return;
      }

      const { fullName, email, password, phone } = req.body;

      if (!fullName || !fullName.trim()) {
        res.status(400).json({ success: false, message: 'Full name is required' });
        return;
      }

      if (!email || !email.includes('@')) {
        res.status(400).json({ success: false, message: 'A valid email address is required' });
        return;
      }

      if (!password || password.length < 8) {
        res.status(400).json({
          success: false,
          message: 'Password must be at least 8 characters long',
        });
        return;
      }

      const cleanEmail = email.trim().toLowerCase();

      // Check if email already exists
      const existing = await query<User>('SELECT id FROM users WHERE email = $1', [cleanEmail]);
      if (existing.rows.length > 0) {
        res.status(409).json({
          success: false,
          message: 'An account with this email address already exists',
        });
        return;
      }

      const saltRounds = 10;
      const passwordHash = await bcrypt.hash(password, saltRounds);

      const result = await withTransaction(async (client) => {
        // Default role is always CITIZEN for public registration
        const insertUserSql = `
          INSERT INTO users (full_name, email, phone, password_hash, role)
          VALUES ($1, $2, $3, $4, 'CITIZEN')
          RETURNING id, full_name, email, phone, role, department, ward_zone, profile_image, preferences, is_active, created_at, updated_at;
        `;
        const userRes = await client.query<SafeUser>(insertUserSql, [
          fullName.trim(),
          cleanEmail,
          phone ? phone.trim() : null,
          passwordHash,
        ]);

        const newUser = userRes.rows[0];

        // Record activity log
        await client.query(
          `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, metadata)
           VALUES ($1, 'USER_REGISTERED', 'USER', $2, $3)`,
          [newUser.id, newUser.id, JSON.stringify({ email: newUser.email, role: newUser.role })]
        );

        return newUser;
      });

      const token = jwt.sign(
        { userId: result.id, role: result.role },
        env.JWT_SECRET,
        { expiresIn: env.JWT_EXPIRES_IN as any }
      );

      res.status(201).json({
        success: true,
        message: 'Account created successfully',
        data: {
          user: result,
          token,
        },
      });
    } catch (error: any) {
      console.error('[AuthController.register]:', error);
      res.status(500).json({
        success: false,
        message: 'Registration failed. Please try again.',
      });
    }
  },

  /**
   * Login with email and password
   */
  async login(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({
          success: false,
          message: 'Email and password are required',
        });
        return;
      }

      const cleanEmail = email.trim().toLowerCase();

      const userRes = await query<User>(
        `SELECT id, full_name, email, phone, password_hash, role, department, ward_zone, profile_image, preferences, is_active, created_at, updated_at
         FROM users 
         WHERE email = $1`,
        [cleanEmail]
      );

      if (userRes.rows.length === 0) {
        res.status(401).json({
          success: false,
          message: 'Invalid email or password',
        });
        return;
      }

      const user = userRes.rows[0];

      if (!user.is_active) {
        res.status(403).json({
          success: false,
          message: 'This account has been deactivated. Please contact support.',
        });
        return;
      }

      const isMatch = await bcrypt.compare(password, user.password_hash);
      if (!isMatch) {
        res.status(401).json({
          success: false,
          message: 'Invalid email or password',
        });
        return;
      }

      // Log login event
      await query(
        `INSERT INTO activity_logs (user_id, action, entity_type, entity_id)
         VALUES ($1, 'USER_LOGIN', 'USER', $2)`,
        [user.id, user.id]
      );

      const token = jwt.sign(
        { userId: user.id, role: user.role },
        env.JWT_SECRET,
        { expiresIn: env.JWT_EXPIRES_IN as any }
      );

      const { password_hash, ...safeUser } = user;

      res.status(200).json({
        success: true,
        message: 'Signed in successfully',
        data: {
          user: safeUser,
          token,
        },
      });
    } catch (error: any) {
      console.error('[AuthController.login]:', error);
      res.status(500).json({
        success: false,
        message: 'Sign in failed. Please try again.',
      });
    }
  },

  /**
   * Get authenticated user profile
   */
  async getMe(req: AuthRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      // Count reports submitted and resolved for this user
      const statsRes = await query<{ total_reports: string; resolved_reports: string }>(
        `SELECT 
           COUNT(*) as total_reports,
           COUNT(*) FILTER (WHERE status = 'RESOLVED') as resolved_reports
         FROM reports 
         WHERE user_id = $1`,
        [req.user.id]
      );

      const stats = statsRes.rows[0] || { total_reports: '0', resolved_reports: '0' };

      res.status(200).json({
        success: true,
        message: 'User profile retrieved',
        data: {
          ...req.user,
          reportsSubmitted: parseInt(stats.total_reports, 10),
          reportsResolved: parseInt(stats.resolved_reports, 10),
        },
      });
    } catch (error: any) {
      console.error('[AuthController.getMe]:', error);
      res.status(500).json({ success: false, message: 'Failed to retrieve profile' });
    }
  },

  /**
   * Update profile information
   */
  async updateProfile(req: AuthRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      const { fullName, phone, department, wardZone, profileImage } = req.body;

      if (fullName !== undefined && !fullName.trim()) {
        res.status(400).json({ success: false, message: 'Full name cannot be empty' });
        return;
      }

      // Only Authority or Admin can edit department/ward assignment directly
      const canEditDept = req.user.role === 'AUTHORITY' || req.user.role === 'ADMIN';

      const updateSql = `
        UPDATE users
        SET full_name = COALESCE($1, full_name),
            phone = COALESCE($2, phone),
            department = CASE WHEN $3::boolean THEN COALESCE($4, department) ELSE department END,
            ward_zone = COALESCE($5, ward_zone),
            profile_image = COALESCE($6, profile_image),
            updated_at = NOW()
        WHERE id = $7
        RETURNING id, full_name, email, phone, role, department, ward_zone, profile_image, preferences, is_active, created_at, updated_at;
      `;

      const result = await query<SafeUser>(updateSql, [
        fullName ? fullName.trim() : null,
        phone !== undefined ? phone.trim() : null,
        canEditDept,
        department !== undefined ? department.trim() : null,
        wardZone !== undefined ? wardZone.trim() : null,
        profileImage !== undefined ? profileImage.trim() : null,
        req.user.id,
      ]);

      await query(
        `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, metadata)
         VALUES ($1, 'PROFILE_UPDATED', 'USER', $2, $3)`,
        [req.user.id, req.user.id, JSON.stringify({ updatedFields: Object.keys(req.body || {}) })]
      );

      res.status(200).json({
        success: true,
        message: 'Profile updated successfully',
        data: result.rows[0],
      });
    } catch (error: any) {
      console.error('[AuthController.updateProfile]:', error);
      res.status(500).json({ success: false, message: 'Failed to update profile' });
    }
  },

  /**
   * Update user notification, privacy, and UI preferences
   */
  async updatePreferences(req: AuthRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      const currentPrefs = req.user.preferences || {
        emailAlerts: true,
        pushAlerts: true,
        statusAlerts: true,
        smsAlerts: false,
        publicProfile: false,
        defaultMapView: 'grid',
        compactCards: false,
        highContrast: false,
        reducedMotion: false,
        onDuty: true,
        language: 'en',
      };

      const incoming = req.body || {};
      const merged = {
        emailAlerts: typeof incoming.emailAlerts === 'boolean' ? incoming.emailAlerts : currentPrefs.emailAlerts,
        pushAlerts: typeof incoming.pushAlerts === 'boolean' ? incoming.pushAlerts : currentPrefs.pushAlerts,
        statusAlerts: typeof incoming.statusAlerts === 'boolean' ? incoming.statusAlerts : currentPrefs.statusAlerts,
        smsAlerts: typeof incoming.smsAlerts === 'boolean' ? incoming.smsAlerts : !!currentPrefs.smsAlerts,
        publicProfile: typeof incoming.publicProfile === 'boolean' ? incoming.publicProfile : currentPrefs.publicProfile,
        defaultMapView: incoming.defaultMapView === 'map' || incoming.defaultMapView === 'grid'
          ? incoming.defaultMapView
          : currentPrefs.defaultMapView,
        compactCards: typeof incoming.compactCards === 'boolean' ? incoming.compactCards : currentPrefs.compactCards,
        highContrast: typeof incoming.highContrast === 'boolean' ? incoming.highContrast : !!currentPrefs.highContrast,
        reducedMotion: typeof incoming.reducedMotion === 'boolean' ? incoming.reducedMotion : !!currentPrefs.reducedMotion,
        onDuty: typeof incoming.onDuty === 'boolean' ? incoming.onDuty : (currentPrefs.onDuty ?? true),
        language: typeof incoming.language === 'string' && incoming.language.trim() ? incoming.language.trim() : (currentPrefs.language || 'en'),
      };

      const result = await query<SafeUser>(
        `UPDATE users
         SET preferences = $1::jsonb, updated_at = NOW()
         WHERE id = $2
         RETURNING id, full_name, email, phone, role, department, ward_zone, profile_image, preferences, is_active, created_at, updated_at`,
        [JSON.stringify(merged), req.user.id]
      );

      res.status(200).json({
        success: true,
        message: 'Preferences updated successfully',
        data: result.rows[0],
      });
    } catch (error: any) {
      console.error('[AuthController.updatePreferences]:', error);
      res.status(500).json({ success: false, message: 'Failed to update preferences' });
    }
  },

  /**
   * Change authenticated user's password
   */
  async changePassword(req: AuthRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      const { currentPassword, newPassword } = req.body;

      if (!currentPassword || !newPassword) {
        res.status(400).json({
          success: false,
          message: 'Current password and new password are required',
        });
        return;
      }

      if (newPassword.length < 8) {
        res.status(400).json({
          success: false,
          message: 'New password must be at least 8 characters long',
        });
        return;
      }

      const userRes = await query<{ password_hash: string }>(
        'SELECT password_hash FROM users WHERE id = $1',
        [req.user.id]
      );

      if (userRes.rows.length === 0) {
        res.status(404).json({ success: false, message: 'User not found' });
        return;
      }

      const isMatch = await bcrypt.compare(currentPassword, userRes.rows[0].password_hash);
      if (!isMatch) {
        res.status(400).json({
          success: false,
          message: 'Current password is incorrect',
        });
        return;
      }

      const newHash = await bcrypt.hash(newPassword, 10);
      await query(
        'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
        [newHash, req.user.id]
      );

      await query(
        `INSERT INTO activity_logs (user_id, action, entity_type, entity_id)
         VALUES ($1, 'PASSWORD_CHANGED', 'USER', $2)`,
        [req.user.id, req.user.id]
      );

      res.status(200).json({
        success: true,
        message: 'Password updated successfully',
      });
    } catch (error: any) {
      console.error('[AuthController.changePassword]:', error);
      res.status(500).json({ success: false, message: 'Failed to update password' });
    }
  },

  /**
   * Upload profile avatar image
   */
  async uploadAvatar(req: AuthRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      if (!req.file) {
        res.status(400).json({ success: false, message: 'Avatar image file is required' });
        return;
      }

      const avatarUrl = `/uploads/avatars/${req.file.filename}`;
      const result = await query<SafeUser>(
        `UPDATE users
         SET profile_image = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING id, full_name, email, phone, role, department, ward_zone, profile_image, preferences, is_active, created_at, updated_at`,
        [avatarUrl, req.user.id]
      );

      await query(
        `INSERT INTO activity_logs (user_id, action, entity_type, entity_id)
         VALUES ($1, 'AVATAR_UPDATED', 'USER', $2)`,
        [req.user.id, req.user.id]
      );

      res.status(200).json({
        success: true,
        message: 'Profile avatar uploaded successfully',
        data: result.rows[0],
      });
    } catch (error: any) {
      console.error('[AuthController.uploadAvatar]:', error);
      res.status(500).json({ success: false, message: 'Failed to upload profile avatar' });
    }
  },

  /**
   * Get authenticated user's security & account activity log
   */
  async getActivity(req: AuthRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      const logsRes = await query(
        `SELECT id, action, entity_type, entity_id, metadata, created_at
         FROM activity_logs
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 20`,
        [req.user.id]
      );

      res.status(200).json({
        success: true,
        message: 'Account activity retrieved',
        data: logsRes.rows,
      });
    } catch (error: any) {
      console.error('[AuthController.getActivity]:', error);
      res.status(500).json({ success: false, message: 'Failed to retrieve account activity' });
    }
  },

  /**
   * Soft-deactivate authenticated user's own account after password confirmation
   */
  async deactivateAccount(req: AuthRequest, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      if (req.user.role === 'ADMIN') {
        res.status(400).json({
          success: false,
          message: 'Administrator accounts cannot self-deactivate. Transfer admin privileges first.',
        });
        return;
      }

      const { password } = req.body || {};
      if (!password) {
        res.status(400).json({
          success: false,
          message: 'Please enter your password to confirm account deactivation.',
        });
        return;
      }

      const userRes = await query<{ password_hash: string }>(
        'SELECT password_hash FROM users WHERE id = $1',
        [req.user.id]
      );

      if (userRes.rows.length === 0) {
        res.status(404).json({ success: false, message: 'User not found' });
        return;
      }

      const isMatch = await bcrypt.compare(password, userRes.rows[0].password_hash);
      if (!isMatch) {
        res.status(401).json({ success: false, message: 'Incorrect password' });
        return;
      }

      await query('UPDATE users SET is_active = false, updated_at = NOW() WHERE id = $1', [
        req.user.id,
      ]);

      await query(
        `INSERT INTO activity_logs (user_id, action, entity_type, entity_id)
         VALUES ($1, 'ACCOUNT_DEACTIVATED', 'USER', $2)`,
        [req.user.id, req.user.id]
      );

      res.status(200).json({
        success: true,
        message: 'Your account has been deactivated.',
      });
    } catch (error: any) {
      console.error('[AuthController.deactivateAccount]:', error);
      res.status(500).json({ success: false, message: 'Failed to deactivate account' });
    }
  },
};
