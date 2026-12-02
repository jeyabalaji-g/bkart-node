jest.mock("dotenv", () => ({ config: jest.fn() }));
jest.mock("../config/db", () => ({ promise: jest.fn(), end: jest.fn() }));
const { withSqlDiagnostics, summarize } = require("../scripts/diagnose");

describe("read-only diagnostics helpers", () => {
    test("reports the SQL statement that failed and blocks writes", async () => {
        const pool = { query: jest.fn().mockRejectedValue(new Error("Unknown column")) };
        const tracked = withSqlDiagnostics(pool);
        await expect(tracked.query("SELECT missing FROM patients", [])).rejects.toMatchObject({ failedSql: "SELECT missing FROM patients" });
        await expect(tracked.query("UPDATE patients SET status = ?", ["Inactive"])).rejects.toThrow("blocked a non-SELECT query");
        expect(pool.query).toHaveBeenCalledTimes(1);
    });

    test("counts the rows represented by each service result shape", () => {
        expect(summarize([{ id: 1 }, { id: 2 }])).toBe(2);
        expect(summarize({ items: [{ id: 1 }] })).toBe(1);
        expect(summarize({ todaySchedule: [{ id: 1 }, { id: 2 }] })).toBe(2);
    });
});
