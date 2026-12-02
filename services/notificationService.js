const db = require("../config/db");

const notificationService = {
    mapRowToNotification(row) {
        if (!row) return null;
        return {
            id: row.notification_code || String(row.id),
            dbId: row.id,
            notificationCode: row.notification_code,
            category: row.category,
            title: row.title,
            message: row.message,
            timestamp: row.created_at,
            createdAt: row.created_at,
            read: Boolean(row.is_read),
            isRead: Boolean(row.is_read),
            readAt: row.read_at
        };
    },

    async getNotifications({ page = 1, limit = 20, category = "", unreadOnly = false, userId = null } = {}) {
        const pool = db.promise();
        const conditions = [];
        const params = [];

        if (userId) {
            conditions.push("(user_id = ? OR user_id IS NULL)");
            params.push(userId);
        }

        if (category && category !== "All") {
            conditions.push("category = ?");
            params.push(category);
        }

        if (unreadOnly === true || unreadOnly === "true") {
            conditions.push("is_read = FALSE");
        }

        const whereSql = conditions.length > 0 ? "WHERE " + conditions.join(" AND ") : "";

        const countSql = `SELECT COUNT(*) as total FROM notifications ${whereSql}`;
        const [countRes] = await pool.query(countSql, params);
        const totalRecords = countRes[0].total;
        const totalPages = Math.ceil(totalRecords / limit) || 1;
        const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);

        const fetchSql = `
            SELECT * FROM notifications 
            ${whereSql} 
            ORDER BY created_at DESC 
            LIMIT ? OFFSET ?
        `;
        const [rows] = await pool.query(fetchSql, [...params, parseInt(limit, 10), parseInt(offset, 10)]);

        return {
            notifications: rows.map(r => this.mapRowToNotification(r)),
            totalRecords,
            totalPages,
            currentPage: Number(page)
        };
    },

    async getUnreadCount(userId = null) {
        const pool = db.promise();
        let sql = "SELECT COUNT(*) as count FROM notifications WHERE is_read = FALSE";
        const params = [];

        if (userId) {
            sql += " AND (user_id = ? OR user_id IS NULL)";
            params.push(userId);
        }

        const [rows] = await pool.query(sql, params);
        return { count: rows[0].count };
    },

    async markAsRead(id) {
        const pool = db.promise();
        const [rows] = await pool.query(
            "SELECT * FROM notifications WHERE id = ? OR notification_code = ? LIMIT 1",
            [id, id]
        );

        if (rows.length === 0) {
            const err = new Error("Notification not found");
            err.status = 404;
            throw err;
        }

        const notif = rows[0];
        await pool.query("UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE id = ?", [notif.id]);
        return this.mapRowToNotification({ ...notif, is_read: 1, read_at: new Date() });
    },

    async markAllAsRead(userId = null) {
        const pool = db.promise();
        let sql = "UPDATE notifications SET is_read = TRUE, read_at = NOW() WHERE is_read = FALSE";
        const params = [];

        if (userId) {
            sql += " AND (user_id = ? OR user_id IS NULL)";
            params.push(userId);
        }

        const [res] = await pool.query(sql, params);
        return { updated: res.affectedRows };
    }
};

module.exports = notificationService;
