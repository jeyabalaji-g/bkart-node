const db = require("../config/db");
const dashboardService = require("../services/dashboardService");
const appointmentService = require("../services/appointmentService");
const providerService = require("../services/providerService");
const patientRecordService = require("../services/patientRecordService");
const authService = require("../services/authService");

const withSqlDiagnostics = (pool) => ({
    query: async (sql, params = []) => {
        if (!/^\s*SELECT\b/i.test(sql)) throw new Error("Diagnostic blocked a non-SELECT query");
        try {
            return await pool.query(sql, params);
        } catch (error) {
            error.failedSql = error.sql || sql;
            throw error;
        }
    }
});

const summarize = (result) => {
    if (Array.isArray(result)) return result.length;
    if (Array.isArray(result?.items)) return result.items.length;
    if (Array.isArray(result?.todaySchedule)) return result.todaySchedule.length;
    return result ? 1 : 0;
};

const run = async () => {
    const rawPool = db.promise();
    const trackedPool = withSqlDiagnostics(rawPool);
    const originalPromise = db.promise;
    db.promise = () => trackedPool;
    let failed = false;

    const report = async (label, action) => {
        try {
            const result = await action();
            console.log(`${label}: OK (row count ${summarize(result)})`);
            return result;
        } catch (error) {
            failed = true;
            console.error(`${label}: ERROR: ${error.message}`);
            console.error(`SQL: ${error.failedSql || error.sql || "unavailable (error occurred before a query was issued)"}`);
            return null;
        }
    };

    try {
        await report("Dashboard summary", () => dashboardService.getSummary({ range: "7days", provider: "" }));
        const today = new Date();
        const startDate = today.toISOString().slice(0, 10);
        const end = new Date(today);
        end.setDate(end.getDate() + 6);
        const endDate = end.toISOString().slice(0, 10);
        await report("Calendar range query", () => appointmentService.getCalendarAppointments({ startDate, endDate }));
        await report("Providers list", () => providerService.list({ status: "Active", page: 1, limit: 10 }));
        await report("Patients list", () => patientRecordService.list({ status: "Active", page: 1, limit: 10 }));

        const users = await report("Auth status user lookup", async () => {
            const [rows] = await trackedPool.query("SELECT id FROM users ORDER BY id LIMIT 1");
            return rows;
        });
        const [user] = users || [];
        if (user?.id) {
            const account = await report("Auth status check", () => authService.getAccountStatus(user.id));
            if (account) console.log(`Auth status value for user ${account.id}: ${account.status ?? "NULL"}`);
        } else {
            console.log("Auth status check: SKIPPED (users table has no rows)");
        }

        for (const [label, sql] of [
            ["Distinct patients.status", "SELECT DISTINCT status FROM patients ORDER BY status"],
            ["Distinct users.role", "SELECT DISTINCT role FROM users ORDER BY role"],
            ["Distinct users.status", "SELECT DISTINCT status FROM users ORDER BY status"]
        ]) {
            const result = await report(label, async () => {
                const [rows] = await trackedPool.query(sql);
                return rows;
            });
            if (result) console.log(`${label} values: ${JSON.stringify(result.map((row) => row.status ?? row.role ?? null))}`);
        }

        for (const table of ["patients", "users", "appointments"]) {
            const result = await report(`${table} row count`, async () => {
                const [rows] = await trackedPool.query(`SELECT COUNT(*) AS total FROM ${table}`);
                return rows;
            });
            if (result?.[0]) console.log(`${table}: ${Number(result[0].total || 0)}`);
        }
    } finally {
        db.promise = originalPromise;
        db.end();
    }
    if (failed) process.exitCode = 1;
};

if (require.main === module) run();
module.exports = { run, withSqlDiagnostics, summarize };
