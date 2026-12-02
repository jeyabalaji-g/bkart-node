const db = require("../config/db");
const bcrypt = require("bcrypt");
const PROVIDER_ROLES = ["Provider", "Doctor", "Physician", "Clinician"];

const shape = (row) => ({
    id: Number(row.id), name: row.name, email: row.email, phone: row.phone || "",
    specialty: row.specialty || "", department: row.department || "General Medicine",
    role: row.role, status: String(row.status || "inactive").toLowerCase() === "active" ? "Active" : "Inactive"
});
const getById = async (id) => {
    const [rows] = await db.promise().query(`SELECT u.id, u.name, u.email, u.role, u.status, s.phone, s.specialty, s.department
        FROM users u LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.id = ? LIMIT 1`, [id]);
    return rows[0] ? shape(rows[0]) : null;
};
const list = async ({ search = "", status = "Active", page = 1, limit = 10 } = {}) => {
    const pageNumber = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 10));
    const term = `%${String(search).trim()}%`;
    const statusClause = status === "All" ? "1 = 1" : "LOWER(COALESCE(NULLIF(TRIM(u.status), ''), 'active')) = LOWER(?)";
    const roles = PROVIDER_ROLES.map((role) => role.toLowerCase());
    const filterValues = status === "All" ? [...roles, term, term, term, term] : [...roles, status, term, term, term, term];
    const pool = db.promise();
    const [[count]] = await pool.query(`SELECT COUNT(*) AS total FROM users u LEFT JOIN user_settings s ON s.user_id = u.id WHERE (LOWER(u.role) = ? OR LOWER(u.role) = ? OR LOWER(u.role) = ? OR LOWER(u.role) = ?) AND ${statusClause} AND (u.name LIKE ? OR u.email LIKE ? OR s.specialty LIKE ? OR s.department LIKE ?)`, filterValues);
    const [rows] = await pool.query(`SELECT u.id, u.name, u.email, u.role, u.status, s.phone, s.specialty, s.department FROM users u LEFT JOIN user_settings s ON s.user_id = u.id WHERE (LOWER(u.role) = ? OR LOWER(u.role) = ? OR LOWER(u.role) = ? OR LOWER(u.role) = ?) AND ${statusClause} AND (u.name LIKE ? OR u.email LIKE ? OR s.specialty LIKE ? OR s.department LIKE ?) ORDER BY u.name LIMIT ? OFFSET ?`, [...filterValues, pageSize, (pageNumber - 1) * pageSize]);
    return { items: rows.map(shape), page: pageNumber, limit: pageSize, total: Number(count.total), totalPages: Math.ceil(Number(count.total) / pageSize) };
};
const assertEmailAvailable = async (email, excludingId = null) => {
    const [rows] = await db.promise().query("SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND (? IS NULL OR id <> ?) LIMIT 1", [email, excludingId, excludingId]);
    if (rows.length) {
        const error = new Error("A user with this email address already exists.");
        error.statusCode = 409;
        throw error;
    }
};
const asEmailConflict = (error) => {
    if (error.code !== "ER_DUP_ENTRY") return error;
    const conflict = new Error("A user with this email address already exists.");
    conflict.statusCode = 409;
    return conflict;
};
const create = async (data) => {
    await assertEmailAvailable(data.email);
    const connection = await db.promise().getConnection();
    try {
        await connection.beginTransaction();
        const password = await bcrypt.hash(data.password, 10);
        const [result] = await connection.query("INSERT INTO users (name, email, password, role, status) VALUES (?, ?, ?, ?, ?)", [data.name.trim(), data.email.trim().toLowerCase(), password, data.role, data.status || "Active"]);
        await connection.query("INSERT INTO user_settings (user_id, full_name, email, phone, role, specialty, department) VALUES (?, ?, ?, ?, ?, ?, ?)", [result.insertId, data.name.trim(), data.email.trim().toLowerCase(), data.phone || null, data.role, data.specialty || null, data.department || null]);
        await connection.commit();
        return getById(result.insertId);
    } catch (error) {
        await connection.rollback();
        throw asEmailConflict(error);
    } finally {
        connection.release();
    }
};
const update = async (id, data) => {
    const current = await getById(id);
    if (!current) return null;
    if (data.email && data.email.toLowerCase() !== current.email.toLowerCase()) await assertEmailAvailable(data.email, id);
    const next = { ...current, ...data };
    const hashedPassword = data.password ? await bcrypt.hash(data.password, 10) : null;
    const connection = await db.promise().getConnection();
    try {
        await connection.beginTransaction();
        await connection.query("UPDATE users SET name = ?, email = ?, role = ?, status = ?, password = IF(? IS NULL, password, ?) WHERE id = ?", [next.name.trim(), next.email.trim().toLowerCase(), next.role, next.status, hashedPassword, hashedPassword, id]);
        await connection.query("INSERT INTO user_settings (user_id, full_name, email, phone, role, specialty, department) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), email = VALUES(email), phone = VALUES(phone), role = VALUES(role), specialty = VALUES(specialty), department = VALUES(department)", [id, next.name.trim(), next.email.trim().toLowerCase(), next.phone || null, next.role, next.specialty || null, next.department || null]);
        await connection.commit();
        return getById(id);
    } catch (error) {
        await connection.rollback();
        throw asEmailConflict(error);
    } finally {
        connection.release();
    }
};
const deactivate = async (id) => {
    const [result] = await db.promise().query("UPDATE users SET status = ? WHERE id = ? AND status <> ?", ["Inactive", id, "Inactive"]);
    return result.affectedRows > 0;
};
module.exports = { PROVIDER_ROLES, list, getById, create, update, deactivate };
