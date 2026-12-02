const db = require("../config/db");

const REQUIRED_COLUMNS = {
    users: ["id", "name", "email", "password", "role", "status"],
    user_settings: ["user_id", "full_name", "email", "phone", "role", "specialty", "department"],
    patients: ["id", "first_name", "last_name", "dob", "gender", "phone", "email", "blood_group", "address", "status", "created_at"],
    appointments: ["id", "appointment_number", "patient_id", "provider_id", "provider_name", "department", "appointment_date", "start_time", "end_time", "appointment_type", "status", "reason_for_visit", "notes", "created_by", "created_at"],
    invoices: ["invoice_date", "due_date", "paid_amount", "balance_amount", "status"],
    audit_logs: ["id", "action", "entity_type", "entity_id", "details", "created_at"]
};

const checkSchema = async (pool) => {
    const [[versionRow]] = await pool.query("SELECT VERSION() AS mysqlVersion");
    const [rows] = await pool.query(
        "SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE()"
    );
    const existing = new Map();
    for (const row of rows) {
        const tableName = String(row.tableName).toLowerCase();
        if (!existing.has(tableName)) existing.set(tableName, new Set());
        existing.get(tableName).add(String(row.columnName).toLowerCase());
    }
    const missing = [];
    for (const [table, columns] of Object.entries(REQUIRED_COLUMNS)) {
        for (const column of columns) {
            if (!existing.get(table)?.has(column)) missing.push({ table, column });
        }
    }
    return { mysqlVersion: versionRow?.mysqlVersion || "unknown", missing };
};

const run = async () => {
    const pool = db.promise();
    try {
        const result = await checkSchema(pool);
        console.log(`MySQL version: ${result.mysqlVersion}`);
        if (!result.missing.length) {
            console.log("Schema check passed: all required tables and columns are present.");
            return;
        }
        console.error("Schema check found missing columns:");
        result.missing.forEach(({ table, column }) => console.error(`- ${table}.${column}`));
        process.exitCode = 1;
    } catch (error) {
        console.error(`Schema check failed: ${error.message}`);
        process.exitCode = 1;
    } finally {
        db.end();
    }
};

if (require.main === module) run();
module.exports = { REQUIRED_COLUMNS, checkSchema };
