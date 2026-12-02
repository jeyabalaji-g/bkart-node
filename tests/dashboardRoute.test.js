jest.mock("dotenv", () => ({ config: jest.fn() }));
jest.mock("../config/db", () => ({ query: jest.fn(), promise: jest.fn() }));

const jwt = require("jsonwebtoken");
const request = require("supertest");
const pool = require("../config/db");
const app = require("../server");

const integrationRows = [
    [{ today_count: 1, previous_count: 0, range_count: 1, no_show_count: 0, eligible_count: 1 }],
    [{ current_count: 1, previous_count: 0 }],
    [{ current_revenue: "100.00", previous_revenue: "0.00", outstanding: "50.00" }],
    [{ appointment_number: "APT-INT", start_time: "09:00", end_time: "09:30", patient_id: 1, patient_name: "Integration Patient", appointment_type: "Review", provider_name: "Dr. Integration", status: "Scheduled" }],
    [{ month_start: "2026-12-01", revenue: "100.00" }],
    [{ status: "Paid", count: 1 }],
    [{ status: "Scheduled", count: 1 }],
    [{ id: 1, first_name: "Integration", last_name: "Patient", created_at: "2026-12-02" }],
    [],
    [],
    [{ unconfirmed: 1, overdue: 0, incomplete: 0 }]
];

describe("GET /api/dashboard/summary", () => {
    beforeEach(() => {
        process.env.JWT_SECRET = "dashboard-integration-test-secret";
        pool.query.mockReset();
        pool.promise.mockReturnValue({ query: pool.query });
        pool.query.mockResolvedValueOnce([[{ status: "active" }]]);
        integrationRows.forEach((rows) => pool.query.mockResolvedValueOnce([rows]));
    });

    test("returns the protected dashboard summary using the mocked database", async () => {
        const token = jwt.sign({ id: 1, role: "Staff" }, process.env.JWT_SECRET);
        const response = await request(app).get("/api/dashboard/summary?range=7days&provider=Dr.%20Integration").set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.filters).toEqual({ range: "7days", provider: "Dr. Integration" });
        expect(response.body.data.todaySchedule[0].id).toBe("APT-INT");
        expect(pool.query).toHaveBeenCalledTimes(12);
    });

    test("rejects invalid query filters before querying the database", async () => {
        const token = jwt.sign({ id: 1 }, process.env.JWT_SECRET);
        const response = await request(app).get("/api/dashboard/summary?range=forever").set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
        expect(pool.query).toHaveBeenCalledTimes(1);
    });

    test("rejects provider names longer than the supported limit", async () => {
        const token = jwt.sign({ id: 1 }, process.env.JWT_SECRET);
        const provider = "P".repeat(151);
        const response = await request(app).get("/api/dashboard/summary").query({ provider }).set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(400);
        expect(response.body.errors[0]).toMatch(/provider/);
        expect(pool.query).toHaveBeenCalledTimes(1);
    });

    test("requires JWT authentication", async () => {
        const response = await request(app).get("/api/dashboard/summary");
        expect(response.status).toBe(401);
        expect(pool.query).not.toHaveBeenCalled();
    });
});
