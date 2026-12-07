import { Response } from 'express';
import bcrypt from 'bcryptjs';
import { query, withTransaction } from '../config/db';
import { broadcast, emitToUser } from '../services/socket.service';
import { AuthRequest, SafeUser } from '../types';

export const adminController = {
  /**
   * System-wide statistics and analytics for Admin Dashboard
   */
  async getStats(req: AuthRequest, res: Response): Promise<void> {
    try {
      // 1. User metrics
      const usersRes = await query<{
        total_users: string;
        citizens: string;
        authorities: string;
        admins: string;
      }>(`
        SELECT 
          COUNT(*) as total_users,
          COUNT(*) FILTER (WHERE role = 'CITIZEN') as citizens,
          COUNT(*) FILTER (WHERE role = 'AUTHORITY') as authorities,
          COUNT(*) FILTER (WHERE role = 'ADMIN') as admins
        FROM users
      `);

      // 2. Report metrics
      const reportsRes = await query<{
        total_reports: string;
        open_reports: string;
        resolved_reports: string;
        high_severity: string;
      }>(`
        SELECT 
          COUNT(*) as total_reports,
          COUNT(*) FILTER (WHERE status != 'RESOLVED' AND status != 'REJECTED') as open_reports,
          COUNT(*) FILTER (WHERE status = 'RESOLVED') as resolved_reports,
          COUNT(*) FILTER (WHERE severity = 'HIGH' AND status != 'RESOLVED') as high_severity
        FROM reports
      `);

      // 3. Category breakdown
      const categoryRes = await query<{ name: string; count: string }>(`
        SELECT c.name, COUNT(r.id) as count
        FROM categories c
        LEFT JOIN reports r ON c.id = r.category_id
        GROUP BY c.id, c.name
        ORDER BY count DESC
      `);

      // 4. Status breakdown
      const statusRes = await query<{ status: string; count: string }>(`
        SELECT status, COUNT(*) as count
        FROM reports
        GROUP BY status
        ORDER BY count DESC
      `);

      // 5. Severity breakdown
      const severityRes = await query<{ severity: string; count: string }>(`
        SELECT severity, COUNT(*) as count
        FROM reports
        GROUP BY severity
        ORDER BY count DESC
      `);

      // 6. Recent activity logs
      const activityRes = await query(`
        SELECT l.*, u.full_name as user_name, u.email as user_email
        FROM activity_logs l
        LEFT JOIN users u ON l.user_id = u.id
        ORDER BY l.created_at DESC
        LIMIT 10
      `);

      const userStats = usersRes.rows[0];
      const reportStats = reportsRes.rows[0];

      res.status(200).json({
        success: true,
        message: 'Admin system statistics retrieved',
        data: {
          metrics: {
            totalUsers: parseInt(userStats.total_users, 10),
            citizensCount: parseInt(userStats.citizens, 10),
            authoritiesCount: parseInt(userStats.authorities, 10),
            adminsCount: parseInt(userStats.admins, 10),
            totalReports: parseInt(reportStats.total_reports, 10),
            openReports: parseInt(reportStats.open_reports, 10),
            resolvedReports: parseInt(reportStats.resolved_reports, 10),
            highSeverityReports: parseInt(reportStats.high_severity, 10),
          },
          breakdowns: {
            byCategory: categoryRes.rows.map((r) => ({ name: r.name, count: parseInt(r.count, 10) })),
            byStatus: statusRes.rows.map((r) => ({ status: r.status, count: parseInt(r.count, 10) })),
            bySeverity: severityRes.rows.map((r) => ({ severity: r.severity, count: parseInt(r.count, 10) })),
          },
          recentActivity: activityRes.rows,
        },
      });
    } catch (error: any) {
      console.error('[AdminController.getStats]:', error);
      res.status(500).json({ success: false, message: 'Failed to retrieve admin stats' });
    }
  },

  /**
   * List all registered users with role and search filters
   */
  async getUsers(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { role, search } = req.query;

      const conditions: string[] = [];
      const params: any[] = [];
      let paramIdx = 1;

      if (role && role !== 'ALL') {
        conditions.push(`role = $${paramIdx++}`);
        params.push((role as string).toUpperCase());
      }

      if (search) {
        conditions.push(`(full_name ILIKE $${paramIdx} OR email ILIKE $${paramIdx})`);
        params.push(`%${search}%`);
        paramIdx++;
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const usersRes = await query<SafeUser>(
        `SELECT id, full_name, email, phone, role, department, ward_zone, profile_image, preferences, is_active, created_at, updated_at
         FROM users
         ${whereClause}
         ORDER BY created_at DESC`,
        params
      );

      res.status(200).json({
        success: true,
        message: 'Users retrieved',
        data: usersRes.rows,
      });
    } catch (error: any) {
      console.error('[AdminController.getUsers]:', error);
      res.status(500).json({ success: false, message: 'Failed to retrieve users' });
    }
  },

  /**
   * Create an authority account (Admin only)
   */
  async createAuthority(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { fullName, email, phone, password, department, wardZone } = req.body;

      if (!fullName || !email || !password) {
        res.status(400).json({
          success: false,
          message: 'Full name, email, and password are required',
        });
        return;
      }

      if (password.length < 8) {
        res.status(400).json({
          success: false,
          message: 'Password must be at least 8 characters long',
        });
        return;
      }

      const cleanEmail = email.trim().toLowerCase();

      const existing = await query('SELECT id FROM users WHERE email = $1', [cleanEmail]);
      if (existing.rows.length > 0) {
        res.status(409).json({ success: false, message: 'Email already registered' });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 10);

      const userRes = await query<SafeUser>(
        `INSERT INTO users (full_name, email, phone, password_hash, role, department, ward_zone)
         VALUES ($1, $2, $3, $4, 'AUTHORITY', $5, $6)
         RETURNING id, full_name, email, phone, role, department, ward_zone, is_active, created_at, updated_at`,
        [
          fullName.trim(),
          cleanEmail,
          phone ? phone.trim() : null,
          passwordHash,
          department ? department.trim() : 'General Civic Response Wing',
          wardZone ? wardZone.trim() : null,
        ]
      );

      // Activity log
      await query(
        `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, metadata)
         VALUES ($1, 'AUTHORITY_CREATED', 'USER', $2, $3)`,
        [req.user!.id, userRes.rows[0].id, JSON.stringify({ email: cleanEmail })]
      );

      res.status(201).json({
        success: true,
        message: 'Authority account created successfully',
        data: userRes.rows[0],
      });
    } catch (error: any) {
      console.error('[AdminController.createAuthority]:', error);
      res.status(500).json({ success: false, message: 'Failed to create authority' });
    }
  },

  /**
   * Toggle user active/inactive status
   */
  async toggleUserStatus(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;

      if (id === req.user?.id) {
        res.status(400).json({ success: false, message: 'Cannot deactivate your own admin account' });
        return;
      }

      const result = await query<SafeUser>(
        `UPDATE users 
         SET is_active = NOT is_active, updated_at = NOW() 
         WHERE id = $1 
         RETURNING id, full_name, email, role, is_active`,
        [id]
      );

      if (result.rows.length === 0) {
        res.status(404).json({ success: false, message: 'User not found' });
        return;
      }

      const user = result.rows[0];

      // Activity log
      await query(
        `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, metadata)
         VALUES ($1, 'USER_STATUS_TOGGLED', 'USER', $2, $3)`,
        [req.user!.id, user.id, JSON.stringify({ is_active: user.is_active })]
      );

      res.status(200).json({
        success: true,
        message: `User account ${user.is_active ? 'activated' : 'deactivated'}`,
        data: user,
      });
    } catch (error: any) {
      console.error('[AdminController.toggleUserStatus]:', error);
      res.status(500).json({ success: false, message: 'Failed to update user status' });
    }
  },

  /**
   * Update user role, department, ward, or active state (Admin only)
   */
  async updateUser(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { role, department, wardZone, isActive } = req.body;

      if (id === req.user?.id && (role && role.toUpperCase() !== 'ADMIN' || isActive === false)) {
        res.status(400).json({
          success: false,
          message: 'Cannot demote or deactivate your own admin account',
        });
        return;
      }

      const cleanRole = role ? role.toUpperCase() : null;
      if (cleanRole && !['CITIZEN', 'AUTHORITY', 'ADMIN'].includes(cleanRole)) {
        res.status(400).json({ success: false, message: 'Invalid role' });
        return;
      }

      const result = await query<SafeUser>(
        `UPDATE users
         SET role = COALESCE($1, role),
             department = COALESCE($2, department),
             ward_zone = COALESCE($3, ward_zone),
             is_active = COALESCE($4, is_active),
             updated_at = NOW()
         WHERE id = $5
         RETURNING id, full_name, email, phone, role, department, ward_zone, profile_image, is_active, created_at, updated_at`,
        [
          cleanRole,
          department !== undefined ? department.trim() : null,
          wardZone !== undefined ? wardZone.trim() : null,
          typeof isActive === 'boolean' ? isActive : null,
          id,
        ]
      );

      if (result.rows.length === 0) {
        res.status(404).json({ success: false, message: 'User not found' });
        return;
      }

      await query(
        `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, metadata)
         VALUES ($1, 'USER_UPDATED_BY_ADMIN', 'USER', $2, $3)`,
        [req.user!.id, id, JSON.stringify({ role: cleanRole, department, wardZone, isActive })]
      );

      res.status(200).json({
        success: true,
        message: 'User account updated successfully',
        data: result.rows[0],
      });
    } catch (error: any) {
      console.error('[AdminController.updateUser]:', error);
      res.status(500).json({ success: false, message: 'Failed to update user account' });
    }
  },

  /**
   * Get all system settings
   */
  async getSettings(_req: AuthRequest, res: Response): Promise<void> {
    try {
      const settingsRes = await query<{
        key: string;
        value: any;
        description: string;
        updated_at: Date;
      }>('SELECT key, value, description, updated_at FROM system_settings ORDER BY key ASC');

      const map: Record<string, any> = {};
      for (const row of settingsRes.rows) {
        map[row.key] = row.value;
      }

      res.status(200).json({
        success: true,
        message: 'System settings retrieved',
        data: {
          settings: map,
          items: settingsRes.rows,
        },
      });
    } catch (error: any) {
      console.error('[AdminController.getSettings]:', error);
      res.status(500).json({ success: false, message: 'Failed to retrieve system settings' });
    }
  },

  /**
   * Update system settings (Admin only)
   */
  async updateSettings(req: AuthRequest, res: Response): Promise<void> {
    try {
      const updates = req.body?.settings || req.body;
      if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
        res.status(400).json({ success: false, message: 'Settings object is required' });
        return;
      }

      const allowedKeys = new Set([
        'platform_name',
        'support_email',
        'helpline_number',
        'auto_assign_authorities',
        'allow_public_registration',
        'require_photo_evidence',
        'max_upload_mb',
        'default_sla_hours',
        'maintenance_mode',
      ]);

      const entries = Object.entries(updates).filter(([key]) => allowedKeys.has(key));
      if (entries.length === 0) {
        res.status(400).json({ success: false, message: 'No valid system setting keys provided' });
        return;
      }

      const updatedMap = await withTransaction(async (client) => {
        for (const [key, val] of entries) {
          await client.query(
            `INSERT INTO system_settings (key, value, updated_by, updated_at)
             VALUES ($1, $2::jsonb, $3, NOW())
             ON CONFLICT (key) DO UPDATE
             SET value = EXCLUDED.value,
                 updated_by = EXCLUDED.updated_by,
                 updated_at = NOW()`,
            [key, JSON.stringify(val), req.user!.id]
          );
        }

        await client.query(
          `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, metadata)
           VALUES ($1, 'SYSTEM_SETTINGS_UPDATED', 'SYSTEM', 'SETTINGS', $2)`,
          [req.user!.id, JSON.stringify(Object.fromEntries(entries))]
        );

        const allRes = await client.query<{ key: string; value: any }>(
          'SELECT key, value FROM system_settings ORDER BY key ASC'
        );
        const result: Record<string, any> = {};
        for (const r of allRes.rows) {
          result[r.key] = r.value;
        }
        return result;
      });

      broadcast('settings:updated', updatedMap);

      res.status(200).json({
        success: true,
        message: 'System settings saved successfully',
        data: { settings: updatedMap },
      });
    } catch (error: any) {
      console.error('[AdminController.updateSettings]:', error);
      res.status(500).json({ success: false, message: 'Failed to update system settings' });
    }
  },

  /**
   * List all categories (including inactive) for Admin management
   */
  async getCategories(_req: AuthRequest, res: Response): Promise<void> {
    try {
      const catRes = await query(
        `SELECT c.*, COUNT(r.id)::int as report_count
         FROM categories c
         LEFT JOIN reports r ON c.id = r.category_id
         GROUP BY c.id
         ORDER BY c.id ASC`
      );
      res.status(200).json({
        success: true,
        message: 'Categories retrieved',
        data: catRes.rows,
      });
    } catch (error: any) {
      console.error('[AdminController.getCategories]:', error);
      res.status(500).json({ success: false, message: 'Failed to retrieve categories' });
    }
  },

  /**
   * Create a new issue category
   */
  async createCategory(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { name, description, icon } = req.body;
      if (!name || !name.trim()) {
        res.status(400).json({ success: false, message: 'Category name is required' });
        return;
      }

      const existing = await query('SELECT id FROM categories WHERE LOWER(name) = LOWER($1)', [
        name.trim(),
      ]);
      if (existing.rows.length > 0) {
        res.status(409).json({ success: false, message: 'Category already exists' });
        return;
      }

      const created = await query(
        `INSERT INTO categories (name, description, icon, is_active)
         VALUES ($1, $2, $3, true)
         RETURNING *`,
        [name.trim(), description?.trim() || '', icon?.trim() || 'AlertTriangle']
      );

      await query(
        `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, metadata)
         VALUES ($1, 'CATEGORY_CREATED', 'CATEGORY', $2, $3)`,
        [req.user!.id, created.rows[0].id.toString(), JSON.stringify({ name: name.trim() })]
      );

      res.status(201).json({
        success: true,
        message: 'Category created successfully',
        data: created.rows[0],
      });
    } catch (error: any) {
      console.error('[AdminController.createCategory]:', error);
      res.status(500).json({ success: false, message: 'Failed to create category' });
    }
  },

  /**
   * Update category details or active status
   */
  async updateCategory(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const catId = parseInt(id, 10);
      if (isNaN(catId)) {
        res.status(400).json({ success: false, message: 'Invalid category ID' });
        return;
      }

      const { name, description, icon, isActive } = req.body;

      const updated = await query(
        `UPDATE categories
         SET name = COALESCE($1, name),
             description = COALESCE($2, description),
             icon = COALESCE($3, icon),
             is_active = COALESCE($4, is_active)
         WHERE id = $5
         RETURNING *`,
        [
          name ? name.trim() : null,
          description !== undefined ? description.trim() : null,
          icon ? icon.trim() : null,
          typeof isActive === 'boolean' ? isActive : null,
          catId,
        ]
      );

      if (updated.rows.length === 0) {
        res.status(404).json({ success: false, message: 'Category not found' });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Category updated successfully',
        data: updated.rows[0],
      });
    } catch (error: any) {
      console.error('[AdminController.updateCategory]:', error);
      res.status(500).json({ success: false, message: 'Failed to update category' });
    }
  },

  /**
   * Assign a report to a specific authority officer
   */
  async assignReportAuthority(req: AuthRequest, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const { authorityId } = req.body;

      if (!authorityId) {
        res.status(400).json({ success: false, message: 'authorityId is required' });
        return;
      }

      const authRes = await query<{ id: string; full_name: string; role: string }>(
        `SELECT id, full_name, role FROM users WHERE id = $1 AND role IN ('AUTHORITY', 'ADMIN') AND is_active = true`,
        [authorityId]
      );

      if (authRes.rows.length === 0) {
        res.status(404).json({ success: false, message: 'Authority officer not found or inactive' });
        return;
      }
      const officer = authRes.rows[0];

      // Support numeric id or report_code
      let reportId = parseInt(id, 10);
      if (isNaN(reportId)) {
        const found = await query<{ id: number }>(
          'SELECT id FROM reports WHERE UPPER(report_code) = UPPER($1)',
          [id]
        );
        if (found.rows.length === 0) {
          res.status(404).json({ success: false, message: 'Report not found' });
          return;
        }
        reportId = found.rows[0].id;
      }

      const result = await withTransaction(async (client) => {
        const repRes = await client.query(
          `UPDATE reports
           SET authority_id = $1, updated_at = NOW()
           WHERE id = $2
           RETURNING *`,
          [authorityId, reportId]
        );

        if (repRes.rows.length === 0) {
          return null;
        }
        const report = repRes.rows[0];

        await client.query(
          `INSERT INTO authority_assignments (report_id, authority_id, assigned_by)
           VALUES ($1, $2, $3)`,
          [reportId, authorityId, req.user!.id]
        );

        await client.query(
          `INSERT INTO report_status_history (report_id, status, note, changed_by)
           VALUES ($1, $2, $3, $4)`,
          [reportId, report.status, `Reassigned to ${officer.full_name} by System Administrator`, req.user!.id]
        );

        const notifRes = await client.query(
          `INSERT INTO notifications (user_id, title, message, type)
           VALUES ($1, $2, $3, 'ACTION')
           RETURNING *`,
          [
            authorityId,
            `New Assignment: ${report.report_code}`,
            `Administrator assigned report ${report.report_code} to you for review.`,
          ]
        );

        await client.query(
          `INSERT INTO activity_logs (user_id, action, entity_type, entity_id, metadata)
           VALUES ($1, 'REPORT_ASSIGNED', 'REPORT', $2, $3)`,
          [req.user!.id, report.report_code, JSON.stringify({ authorityId, authorityName: officer.full_name })]
        );

        return { report, notification: notifRes.rows[0] };
      });

      if (!result) {
        res.status(404).json({ success: false, message: 'Report not found' });
        return;
      }

      emitToUser(authorityId, 'notification:new', result.notification);

      res.status(200).json({
        success: true,
        message: `Report assigned to ${officer.full_name}`,
        data: { ...result.report, authority_name: officer.full_name },
      });
    } catch (error: any) {
      console.error('[AdminController.assignReportAuthority]:', error);
      res.status(500).json({ success: false, message: 'Failed to assign authority' });
    }
  },
};
