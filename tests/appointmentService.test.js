jest.mock("../config/db", () => ({ promise: jest.fn() }));

const db = require("../config/db");
const appointmentService = require("../services/appointmentService");

const sampleAppointment = {
    appointment_number: "APT-TEST-1",
    patient_id: 9,
    provider_id: 22,
    provider_name: "Dr. Example",
    department: "Family Medicine",
    appointment_date: "2026-12-02",
    start_time: "09:00",
    end_time: "09:30",
    appointment_type: "Consultation",
    status: "Scheduled",
    reason_for_visit: "Routine visit",
    notes: ""
};

const makeDatabase = () => {
    const state = { appointments: [], nextId: 1, locks: new Map() };
    const acquire = async (key) => {
        let lock = state.locks.get(key);
        if (!lock) {
            lock = { held: false, waiters: [] };
            state.locks.set(key, lock);
        }
        if (lock.held) await new Promise((resolve) => lock.waiters.push(resolve));
        lock.held = true;
        return () => {
            const next = lock.waiters.shift();
            if (next) next();
            else lock.held = false;
        };
    };

    const resultFor = (row) => ({
        ...row,
        id: row.id,
        patient_name: "Fictional Patient",
        patient_phone: "",
        patient_email: "",
        provider_user_name: "Dr. Example"
    });

    const runQuery = async (sql, params = []) => {
        if (sql.includes("GET_LOCK")) return [[{ acquired: 1 }]];
        if (sql.includes("RELEASE_LOCK")) return [[{ released: 1 }]];
        if (sql.includes("SELECT id FROM patients")) return [[{ id: Number(params[0]) }]];
        if (sql.includes("SELECT id, start_time, end_time FROM appointments")) {
            const [date, omitId, , name, providerId] = params;
            return [state.appointments.filter((item) => item.appointment_date === date
                && item.status !== "Cancelled"
                && item.id !== omitId
                && (item.provider_name === name || (providerId !== null && item.provider_id === providerId)))
                .map(({ id, start_time, end_time }) => ({ id, start_time, end_time }))];
        }
        if (sql.includes("INSERT INTO appointments")) {
            const [appointment_number, patient_id, provider_id, provider_name, department, appointment_date, start_time, end_time, appointment_type, status, reason_for_visit, notes, created_by] = params;
            const row = { id: state.nextId++, appointment_number, patient_id, provider_id, provider_name, department, appointment_date, start_time, end_time, appointment_type, status, reason_for_visit, notes, created_by };
            state.appointments.push(row);
            return [{ insertId: row.id }];
        }
        if (sql.includes("SELECT a.*") && sql.includes("WHERE a.id = ? OR a.appointment_number = ?")) {
            const row = state.appointments.find((item) => item.id === params[0] || item.appointment_number === params[1]);
            return [row ? [resultFor(row)] : []];
        }
        if (sql.includes("SELECT * FROM appointments WHERE id = ? FOR UPDATE")) {
            const row = state.appointments.find((item) => item.id === params[0]);
            return [row ? [{ ...row }] : []];
        }
        if (sql.includes("UPDATE appointments")) {
            const [appointment_date, start_time, end_time, provider_name, provider_id, department, appointment_type, status, reason_for_visit, notes, id] = params;
            const row = state.appointments.find((item) => item.id === id);
            Object.assign(row, { appointment_date, start_time, end_time, provider_name, provider_id, department, appointment_type, status, reason_for_visit, notes });
            return [{ affectedRows: 1 }];
        }
        return [[]];
    };

    const connections = [];
    const getConnection = jest.fn(async () => {
        const acquired = new Map();
        const connection = {
            query: jest.fn(async (sql, params = []) => {
                if (sql.includes("GET_LOCK")) {
                    const release = await acquire(params[0]);
                    acquired.set(params[0], release);
                    return [[{ acquired: 1 }]];
                }
                if (sql.includes("RELEASE_LOCK")) {
                    acquired.get(params[0])?.();
                    acquired.delete(params[0]);
                    return [[{ released: 1 }]];
                }
                return runQuery(sql, params);
            }),
            beginTransaction: jest.fn(async () => {}),
            commit: jest.fn(async () => {}),
            rollback: jest.fn(async () => {}),
            release: jest.fn()
        };
        connections.push(connection);
        return connection;
    });
    const poolQuery = jest.fn(runQuery);
    db.promise.mockReturnValue({ getConnection, query: poolQuery });
    return { state, connections, poolQuery, getConnection };
};

describe("appointment service API-backed calendar", () => {
    test("uses the visible date range, provider, status, type, and search as query parameters", async () => {
        const poolQuery = jest.fn().mockResolvedValue([[], []]);
        db.promise.mockReturnValue({ query: poolQuery });

        await appointmentService.getCalendarAppointments({
            startDate: "2026-12-01", endDate: "2026-12-31", provider: "Dr. Example",
            status: "Scheduled", type: "Consultation", search: "Taylor"
        });

        expect(poolQuery).toHaveBeenCalledTimes(1);
        const [sql, params] = poolQuery.mock.calls[0];
        expect(sql).toContain("a.appointment_type = ?");
        expect(sql).toContain("a.appointment_date >= ? AND a.appointment_date <= ?");
        expect(sql).toContain("a.status = ?");
        expect(sql).toContain("CONCAT(p.first_name, ' ', p.last_name)");
        expect(sql).toContain("p.phone AS patient_phone");
        expect(sql).toContain("u.name AS provider_user_name");
        expect(params).toEqual(["2026-12-01", "2026-12-31", "Dr. Example", "Dr. Example", "Scheduled", "Consultation", "%Taylor%", "%Taylor%", "%Taylor%", "%Taylor%"]);
    });

    test("serializes simultaneous overlapping bookings so one succeeds and the other gets 409", async () => {
        const mock = makeDatabase();
        db.promise.mockReturnValue({ getConnection: mock.getConnection, query: mock.poolQuery });
        const payload = { patientId: 9, providerId: 22, providerName: "Dr. Example", date: "2026-12-02", startTime: "09:00", endTime: "09:30", type: "Consultation" };

        const results = await Promise.allSettled([
            appointmentService.createAppointment(payload, 1),
            appointmentService.createAppointment(payload, 1)
        ]);

        expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
        const rejection = results.find((result) => result.status === "rejected");
        expect(rejection.reason.status).toBe(409);
        expect(rejection.reason.message).toMatch(/Scheduling conflict/i);
        expect(mock.state.appointments).toHaveLength(1);
        expect(mock.connections).toHaveLength(2);
        for (const connection of mock.connections) {
            expect(connection.beginTransaction).toHaveBeenCalledTimes(1);
            expect(connection.commit).toHaveBeenCalledTimes(connection === mock.connections[0] ? 1 : 0);
            expect(connection.query.mock.calls.some(([sql]) => sql.includes("RELEASE_LOCK"))).toBe(true);
            expect(connection.release).toHaveBeenCalledTimes(1);
        }
    });

    test("releases the named lock and connection when the transaction work throws", async () => {
        const mock = makeDatabase();
        const connection = await mock.getConnection();
        connection.query.mockImplementation(async (sql) => {
            if (sql.includes("GET_LOCK")) return [[{ acquired: 1 }]];
            if (sql.includes("RELEASE_LOCK")) return [[{ released: 1 }]];
            if (sql.includes("SELECT id FROM patients")) throw new Error("simulated database error");
            return [[]];
        });
        db.promise.mockReturnValue({ getConnection: jest.fn().mockResolvedValue(connection) });

        await expect(appointmentService.createAppointment({
            patientId: 9, providerName: "Dr. Example", date: "2026-12-02", startTime: "09:00", endTime: "09:30", type: "Consultation"
        })).rejects.toThrow("simulated database error");

        expect(connection.rollback).toHaveBeenCalledTimes(1);
        expect(connection.query.mock.calls.some(([sql]) => sql.includes("RELEASE_LOCK"))).toBe(true);
        expect(connection.release).toHaveBeenCalledTimes(1);
    });
});
