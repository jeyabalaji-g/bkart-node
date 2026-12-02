jest.mock("dotenv", () => ({ config: jest.fn() }));
jest.mock("../config/db", () => ({ promise: jest.fn(), end: jest.fn() }));
const db = require("../config/db");
const { checkSchema } = require("../scripts/checkSchema");

describe("read-only schema checker", () => {
    test("reports missing columns and only issues SELECT queries", async () => {
        const query = jest.fn()
            .mockResolvedValueOnce([[{ mysqlVersion: "8.0-test" }]])
            .mockResolvedValueOnce([[{ tableName: "users", columnName: "id" }]]);
        const result = await checkSchema({ query });
        expect(result.mysqlVersion).toBe("8.0-test");
        expect(result.missing).toContainEqual({ table: "users", column: "status" });
        expect(result.missing).toContainEqual({ table: "audit_logs", column: "created_at" });
        expect(query.mock.calls.map(([sql]) => sql.trim().split(/\s+/)[0])).toEqual(["SELECT", "SELECT"]);
    });
});
