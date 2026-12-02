jest.mock("../config/db", () => ({ query: jest.fn(), promise: jest.fn() }));

const pool = require("../config/db");
pool.promise.mockReturnValue({ query: pool.query });
const dashboardService = require("../services/dashboardService");

const mockRows = () => [
    [{ today_count: 4, previous_count: 3, range_count: 8, no_show_count: 1, eligible_count: 8 }],
    [{ current_count: 5, previous_count: 4 }],
    [{ current_revenue: "1240.50", previous_revenue: "1100.00", outstanding: "320.25" }],
    [{ appointment_number: "APT-TEST", start_time: "09:00", end_time: "09:30", patient_id: 21, patient_name: "Sample Patient", appointment_type: "Follow-up", provider_name: "Dr. Test Provider", status: "Scheduled" }],
    [{ month_start: "2026-11-01", revenue: "1240.50" }],
    [{ status: "Paid", count: 3 }, { status: "Pending", count: 2 }, { status: "Overdue", count: 1 }],
    [{ status: "Completed", count: 6 }, { status: "No Show", count: 1 }],
    [{ id: 21, first_name: "Sample", last_name: "Patient", created_at: "2026-12-01" }],
    [{ appointment_number: "APT-NEXT", appointment_date: "2026-12-03", start_time: "10:00", patient_id: 22, patient_name: "Future Patient", appointment_type: "Consultation", provider_name: "Dr. Test Provider", status: "Confirmed" }],
    [{ id: 9, action: "Patient added", entity_type: "patient", entity_id: "21", details: "Sample Patient added", created_at: "2026-12-02 08:00:00" }],
    [{ unconfirmed: 2, overdue: 1, incomplete: 3 }]
];

describe("dashboardService.getSummary", () => {
    beforeEach(() => {
        pool.query.mockReset();
        pool.promise.mockReturnValue({ query: pool.query });
        mockRows().forEach((rows) => pool.query.mockResolvedValueOnce([rows]));
    });

    test("aggregates KPI, schedule, chart, alerts, and activity data", async () => {
        const result = await dashboardService.getSummary({ range: "7days", provider: "Dr. Test Provider" });

        expect(result.filters).toEqual({ range: "7days", provider: "Dr. Test Provider" });
        expect(result.kpis.appointmentsToday.value).toBe(4);
        expect(result.kpis.revenueMonth.value).toBe(1240.5);
        expect(result.kpis.outstandingBalance.value).toBe(320.25);
        expect(result.todaySchedule[0].patientName).toBe("Sample Patient");
        expect(result.billingSummary).toHaveLength(3);
        expect(result.appointmentStatus.find((item) => item.label === "No Show").value).toBe(1);
        expect(result.alerts.find((item) => item.id === "overdue").count).toBe(1);
        expect(result.recentActivity[0].action).toBe("Patient added");
    });

    test("passes provider and range values as SQL parameters", async () => {
        await dashboardService.getSummary({ range: "30days", provider: "Dr. Test Provider" });
        expect(pool.query).toHaveBeenCalledTimes(11);
        for (const [sql, params] of pool.query.mock.calls) {
            expect(typeof sql).toBe("string");
            expect(Array.isArray(params)).toBe(true);
        }
        expect(pool.query.mock.calls[0][1]).toContain("Dr. Test Provider");
    });

    test("qualifies shared columns in dashboard join and subquery SQL", async () => {
        await dashboardService.getSummary({ range: "7days", provider: "Dr. Test Provider" });
        const sql = pool.query.mock.calls.map(([statement]) => statement);
        expect(sql[3]).toContain("a.status");
        expect(sql[3]).toContain("p.id AS patient_id");
        expect(sql[8]).toContain("a.status IN");
        expect(sql[8]).toContain("p.id AS patient_id");
        expect(sql[10]).toContain("a.status IN");
        expect(sql[10]).toContain("i.status");
        expect(sql[10]).toContain("p.phone");
        expect(sql[10]).toContain("p.email");
        expect(sql[10]).toContain("a.provider_name");
    });

    test("returns zero metrics and empty lists when tables have no rows", async () => {
        pool.query.mockReset();
        pool.promise.mockReturnValue({ query: pool.query });
        for (let index = 0; index < 11; index += 1) pool.query.mockResolvedValueOnce([[]]);
        const result = await dashboardService.getSummary();
        expect(result.kpis.appointmentsToday.value).toBe(0);
        expect(result.kpis.revenueMonth.value).toBe(0);
        expect(result.todaySchedule).toEqual([]);
        expect(result.recentPatients).toEqual([]);
        expect(result.recentActivity).toEqual([]);
        expect(result.alerts.every((item) => item.count === 0)).toBe(true);
    });
});
