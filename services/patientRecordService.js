const db = require("../config/db");

const mapInput = (data) => ({
    firstName: data.firstName,
    lastName: data.lastName,
    dob: data.dob || null,
    gender: data.gender || null,
    phone: data.phone || null,
    email: data.email || null,
    bloodGroup: data.bloodGroup || null,
    address: data.address || null
});
const shape = (row) => {
    const normalized = String(row.status || "").trim().toLowerCase();
    return { ...row, status: normalized === "active" ? "Active" : normalized === "inactive" ? "Inactive" : normalized ? row.status : "Active" };
};

const list = async ({ search = "", status = "Active", page = 1, limit = 10 } = {}) => {
    const pool = db.promise();
    const pageNumber = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 10));
    const searchTerm = String(search).trim();
    const needle = `%${searchTerm}%`;
    const patientNumber = searchTerm.replace(/^PAT-/i, "");
    const patientNumberPattern = `%${patientNumber}%`;
    const searchValues = [needle, needle, patientNumberPattern];
    const statusFilter = status === "All"
        ? "1 = 1"
        : "LOWER(COALESCE(NULLIF(TRIM(status), ''), 'active')) = LOWER(?)";
    const values = status === "All" ? searchValues : [status, ...searchValues];
    const [[count]] = await pool.query(`SELECT COUNT(*) AS total FROM patients WHERE ${statusFilter} AND (CONCAT(first_name, ' ', last_name) LIKE ? OR phone LIKE ? OR CAST(id AS CHAR) LIKE ?)`, values);
    const [rows] = await pool.query(`SELECT id, first_name AS firstName, last_name AS lastName, dob, gender, phone, email, blood_group AS bloodGroup, address, status, created_at AS createdAt FROM patients WHERE ${statusFilter} AND (CONCAT(first_name, ' ', last_name) LIKE ? OR phone LIKE ? OR CAST(id AS CHAR) LIKE ?) ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`, [...values, pageSize, (pageNumber - 1) * pageSize]);
    return { items: rows.map((row) => ({ ...shape(row), patientNumber: `PAT-${row.id}` })), page: pageNumber, limit: pageSize, total: Number(count.total), totalPages: Math.ceil(Number(count.total) / pageSize) };
};

const getById = async (id) => {
    const [rows] = await db.promise().query("SELECT id, first_name AS firstName, last_name AS lastName, dob, gender, phone, email, blood_group AS bloodGroup, address, status, created_at AS createdAt FROM patients WHERE id = ? LIMIT 1", [id]);
    return rows[0] ? { ...shape(rows[0]), patientNumber: `PAT-${rows[0].id}` } : null;
};

const findDuplicate = async (data, excludeId = null) => {
    const patient = mapInput(data);
    if (!patient.dob || !patient.phone) return false;
    const name = `${patient.firstName} ${patient.lastName}`.trim().toLowerCase();
    const [rows] = await db.promise().query(
        `SELECT id FROM patients WHERE LOWER(CONCAT(first_name, ' ', last_name)) = ? AND dob = ? AND phone = ? AND (? IS NULL OR id <> ?) LIMIT 1`,
        [name, patient.dob, patient.phone, excludeId, excludeId]
    );
    return rows.length > 0;
};

const create = async (data) => {
    if (await findDuplicate(data)) {
        const error = new Error("A patient with the same name, date of birth, and phone already exists.");
        error.statusCode = 409;
        throw error;
    }
    const p = mapInput(data);
    const [result] = await db.promise().query(
        "INSERT INTO patients (first_name, last_name, dob, gender, phone, email, blood_group, address, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active')",
        [p.firstName, p.lastName, p.dob, p.gender, p.phone, p.email, p.bloodGroup, p.address]
    );
    return getById(result.insertId);
};

const update = async (id, data) => {
    const existing = await getById(id);
    if (!existing) return null;
    const combined = { ...existing, ...data };
    if (await findDuplicate(combined, id)) {
        const error = new Error("A patient with the same name, date of birth, and phone already exists.");
        error.statusCode = 409;
        throw error;
    }
    const p = mapInput(combined);
    await db.promise().query(
        "UPDATE patients SET first_name = ?, last_name = ?, dob = ?, gender = ?, phone = ?, email = ?, blood_group = ?, address = ? WHERE id = ?",
        [p.firstName, p.lastName, p.dob, p.gender, p.phone, p.email, p.bloodGroup, p.address, id]
    );
    return getById(id);
};

const deactivate = async (id) => {
    const [result] = await db.promise().query("UPDATE patients SET status = ? WHERE id = ? AND status <> ?", ["Inactive", id, "Inactive"]);
    return result.affectedRows > 0;
};

module.exports = { list, getById, findDuplicate, create, update, deactivate };
