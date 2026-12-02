jest.mock("dotenv", () => ({ config: jest.fn() }));
jest.mock("../config/db", () => ({ promise: jest.fn() }));

const jwt = require("jsonwebtoken");
const request = require("supertest");
const db = require("../config/db");
const app = require("../server");

describe("appointment calendar and providers routes", () => {
    let poolQuery;
    let getConnection;
    let token;

    beforeEach(() => {
        process.env.JWT_SECRET = "appointment-route-test-secret";
        token = jwt.sign({ id: 1, role: "Staff" }, process.env.JWT_SECRET);
        poolQuery = jest.fn();
        poolQuery.mockResolvedValueOnce([[{ status: "active" }]]);
        getConnection = jest.fn();
        db.promise.mockReturnValue({ query: poolQuery, getConnection });
    });

    test("returns active providers with pagination", async () => {
        poolQuery
            .mockResolvedValueOnce([[{ total: 1 }]])
            .mockResolvedValueOnce([[{ id: 22, name: "Dr. Alpha", department: "Cardiology", role: "Doctor", status: "active" }]]);

        const response = await request(app).get("/api/providers").set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.items[0]).toMatchObject({ id: 22, name: "Dr. Alpha", phone: "", specialty: "", department: "Cardiology", role: "Doctor", status: "Active" });
    });

    test("applies date, provider, status, type, and search filters to calendar SQL", async () => {
        poolQuery.mockResolvedValueOnce([[], []]);

        const response = await request(app).get("/api/appointments/calendar")
            .query({ startDate: "2026-12-01", endDate: "2026-12-31", provider: "Dr. Alpha", status: "Scheduled", type: "Consultation", search: "Taylor" })
            .set("Authorization", `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body.data).toEqual([]);
        const [sql, params] = poolQuery.mock.calls[1];
        expect(sql).toContain("a.appointment_type = ?");
        expect(params).toEqual(["2026-12-01", "2026-12-31", "Dr. Alpha", "Dr. Alpha", "Scheduled", "Consultation", "%Taylor%", "%Taylor%", "%Taylor%", "%Taylor%"]);
    });

    test("validates partial appointment updates before connecting to the database", async () => {
        const response = await request(app).put("/api/appointments/1")
            .set("Authorization", `Bearer ${token}`)
            .send({ startTime: "15:00", endTime: "14:00" });

        expect(response.status).toBe(400);
        expect(response.body.errors).toContain("end_time must be strictly after start_time");
        expect(getConnection).not.toHaveBeenCalled();
    });

    test("ignores an empty optional patientId filter", async () => {
        poolQuery.mockResolvedValueOnce([[], []]);
        const response = await request(app).get("/api/appointments/calendar")
            .query({ startDate: "2026-12-01", endDate: "2026-12-02", patientId: "" })
            .set("Authorization", `Bearer ${token}`);
        expect(response.status).toBe(200);
        const [sql, params] = poolQuery.mock.calls[1];
        expect(sql).not.toContain("a.patient_id = ?");
        expect(params).toEqual(["2026-12-01", "2026-12-02"]);
    });
});
