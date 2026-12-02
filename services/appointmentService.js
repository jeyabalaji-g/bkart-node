const db = require("../config/db");
const { isTimeOverlapping, formatDate, timeToMinutes } = require("../utils/dateUtils");
const crypto = require("crypto");

const LOCK_TIMEOUT_SECONDS = 3;
const appointmentDetailsSql = `
    SELECT a.*, CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.phone AS patient_phone, p.email AS patient_email, u.name AS provider_user_name
    FROM appointments a
    LEFT JOIN patients p ON a.patient_id = p.id
    LEFT JOIN users u ON a.provider_id = u.id
    WHERE a.id = ? OR a.appointment_number = ?
    LIMIT 1
`;

const providerDateLockNames = ({ providerId, providerName, date }) => {
    const providerKey = providerId !== null && providerId !== undefined && providerId !== ""
        ? `provider-id:${providerId}`
        : `provider-name:${String(providerName || "").trim().toLowerCase()}`;
    const lockFor = (key) => `bkart-appt:${crypto.createHash("sha256").update(`${key}|${date}`).digest("hex").slice(0, 48)}`;
    const names = [lockFor(providerKey)];
    // Keep legacy appointments without provider_id synchronized with appointments linked to a user.
    if (providerId !== null && providerId !== undefined && providerId !== "") {
        names.push(lockFor(`provider-name:${String(providerName || "").trim().toLowerCase()}`));
    }
    return names;
};

const withBookingTransaction = async (lockNames, work) => {
    const connection = await db.promise().getConnection();
    const acquiredLocks = [];
    let transactionOpen = false;
    try {
        for (const lockName of [...new Set(lockNames)].sort()) {
            const [lockRows] = await connection.query("SELECT GET_LOCK(?, ?) AS acquired", [lockName, LOCK_TIMEOUT_SECONDS]);
            if (Number(lockRows[0]?.acquired) !== 1) {
                const error = new Error(Number(lockRows[0]?.acquired) === 0
                    ? "This provider's schedule is being updated. Please retry in a moment."
                    : "The scheduling lock is unavailable. Please retry shortly.");
                error.status = Number(lockRows[0]?.acquired) === 0 ? 409 : 503;
                throw error;
            }
            acquiredLocks.push(lockName);
        }

        await connection.beginTransaction();
        transactionOpen = true;
        const result = await work(connection);
        await connection.commit();
        transactionOpen = false;
        return result;
    } catch (error) {
        if (transactionOpen) {
            try { await connection.rollback(); } catch (rollbackError) { console.error("Appointment transaction rollback failed", rollbackError); }
        }
        throw error;
    } finally {
        for (const lockName of acquiredLocks.reverse()) {
            try {
                await connection.query("SELECT RELEASE_LOCK(?) AS released", [lockName]);
            } catch (releaseError) {
                console.error("Appointment named lock release failed", releaseError);
            }
        }
        connection.release();
    }
};

const appointmentConflict = (date, providerName, providerId, omitId = null) => ({
    sql: `SELECT id, start_time, end_time FROM appointments
        WHERE appointment_date = ? AND status != 'Cancelled'
          AND (? IS NULL OR id != ?)
          AND (provider_name = ? OR (? IS NOT NULL AND provider_id = ?))
        FOR UPDATE`,
    params: [date, omitId, omitId, providerName, providerId, providerId]
});

const appointmentService = {
    /**
     * Map database row to standard EHR appointment object
     */
    mapRowToAppointment(row) {
        if (!row) return null;
        const patientName = row.patient_name || `${row.first_name || ''} ${row.last_name || ''}`.trim();
        const formattedDate = formatDate(row.appointment_date);

        return {
            id: row.appointment_number || String(row.id),
            dbId: row.id,
            appointmentNumber: row.appointment_number,
            appointment_number: row.appointment_number,
            patientId: row.patient_id,
            patient_id: row.patient_id,
            patientName: patientName || `Patient #${row.patient_id}`,
            patient_name: patientName,
            patientPhone: row.patient_phone || row.phone || "",
            patientEmail: row.patient_email || row.email || "",
            providerId: row.provider_id,
            provider_id: row.provider_id,
            providerName: row.provider_name || row.provider_user_name || "Doctor",
            provider_name: row.provider_name || row.provider_user_name || "Doctor",
            department: row.department || "General Medicine",
            date: formattedDate,
            appointmentDate: formattedDate,
            appointment_date: formattedDate,
            startTime: row.start_time,
            start_time: row.start_time,
            endTime: row.end_time,
            end_time: row.end_time,
            type: row.appointment_type,
            appointmentType: row.appointment_type,
            appointment_type: row.appointment_type,
            status: row.status,
            reason: row.reason_for_visit,
            reasonForVisit: row.reason_for_visit,
            reason_for_visit: row.reason_for_visit,
            notes: row.notes,
            createdAt: row.created_at,
            created_at: row.created_at,
            updatedAt: row.updated_at,
            updated_at: row.updated_at
        };
    },

    /**
     * Get paginated appointments with filtering and sorting
     */
    async getAppointments({
        page = 1,
        limit = 10,
        search = "",
        provider = "",
        status = "",
        type = "",
        startDate = "",
        endDate = ""
    } = {}) {
        const pool = db.promise();
        const conditions = [];
        const params = [];

        if (search) {
            conditions.push("(CONCAT(p.first_name, ' ', p.last_name) LIKE ? OR a.appointment_number LIKE ? OR a.reason_for_visit LIKE ?)");
            const q = `%${search.trim()}%`;
            params.push(q, q, q);
        }

        if (provider && provider !== "All") {
            conditions.push("(a.provider_name = ? OR u.name = ?)");
            params.push(provider, provider);
        }

        if (status && status !== "All") {
            conditions.push("a.status = ?");
            params.push(status);
        }

        if (type && type !== "All") {
            conditions.push("a.appointment_type = ?");
            params.push(type);
        }

        if (startDate) {
            conditions.push("a.appointment_date >= ?");
            params.push(startDate);
        }

        if (endDate) {
            conditions.push("a.appointment_date <= ?");
            params.push(endDate);
        }

        const whereSql = conditions.length > 0 ? "WHERE " + conditions.join(" AND ") : "";

        // 1. Total Count
        const countSql = `
            SELECT COUNT(*) AS total
            FROM appointments a
            LEFT JOIN patients p ON a.patient_id = p.id
            LEFT JOIN users u ON a.provider_id = u.id
            ${whereSql}
        `;
        const [countResult] = await pool.query(countSql, params);
        const totalRecords = countResult[0].total;
        const totalPages = Math.ceil(totalRecords / limit) || 1;
        const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);

        // 2. Fetch Records
        const fetchSql = `
            SELECT 
                a.*,
                CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
                p.phone AS patient_phone,
                p.email AS patient_email,
                u.name AS provider_user_name
            FROM appointments a
            LEFT JOIN patients p ON a.patient_id = p.id
            LEFT JOIN users u ON a.provider_id = u.id
            ${whereSql}
            ORDER BY a.appointment_date DESC, a.start_time DESC
            LIMIT ? OFFSET ?
        `;

        const [rows] = await pool.query(fetchSql, [...params, parseInt(limit, 10), parseInt(offset, 10)]);
        const appointments = rows.map(r => this.mapRowToAppointment(r));

        return {
            appointments,
            totalRecords,
            totalPages,
            currentPage: Number(page)
        };
    },

    /**
     * Get appointments for calendar views (Month, Week, Day, List)
     */
    async getCalendarAppointments({ startDate, endDate, provider, status, type, search, patientId } = {}) {
        const pool = db.promise();
        const conditions = [];
        const params = [];

        if (startDate && endDate) {
            conditions.push("a.appointment_date >= ? AND a.appointment_date <= ?");
            params.push(startDate, endDate);
        } else if (startDate) {
            conditions.push("a.appointment_date >= ?");
            params.push(startDate);
        } else if (endDate) {
            conditions.push("a.appointment_date <= ?");
            params.push(endDate);
        }

        if (provider && provider !== "All") {
            conditions.push("(a.provider_name = ? OR u.name = ?)");
            params.push(provider, provider);
        }

        if (status && status !== "All") {
            conditions.push("a.status = ?");
            params.push(status);
        }

        if (type && type !== "All") {
            conditions.push("a.appointment_type = ?");
            params.push(type);
        }

        if (patientId) {
            conditions.push("a.patient_id = ?");
            params.push(patientId);
        }

        if (search) {
            conditions.push("(CONCAT(p.first_name, ' ', p.last_name) LIKE ? OR a.appointment_number LIKE ? OR a.reason_for_visit LIKE ? OR a.provider_name LIKE ?)");
            const query = `%${search.trim()}%`;
            params.push(query, query, query, query);
        }

        const whereSql = conditions.length > 0 ? "WHERE " + conditions.join(" AND ") : "";

        const sql = `
            SELECT 
                a.*,
                CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
                p.phone AS patient_phone,
                p.email AS patient_email,
                u.name AS provider_user_name
            FROM appointments a
            LEFT JOIN patients p ON a.patient_id = p.id
            LEFT JOIN users u ON a.provider_id = u.id
            ${whereSql}
            ORDER BY a.appointment_date ASC, a.start_time ASC
        `;

        const [rows] = await pool.query(sql, params);
        return rows.map(r => this.mapRowToAppointment(r));
    },

    /**
     * Get single appointment by ID (integer primary key or appointment_number like APT-1001)
     */
    async getAppointmentById(id) {
        const pool = db.promise();
        const [rows] = await pool.query(appointmentDetailsSql, [id, id]);
        if (rows.length === 0) {
            const error = new Error("Appointment not found");
            error.status = 404;
            throw error;
        }

        return this.mapRowToAppointment(rows[0]);
    },

    /**
     * Create an appointment with conflict detection
     */
    async createAppointment(data, creatorId = null) {
        let patientId = data.patientId || data.patient_id;
        if (typeof patientId === "string" && patientId.startsWith("PAT-")) {
            patientId = parseInt(patientId.replace("PAT-", ""), 10);
        }
        patientId = parseInt(patientId, 10);
        const date = formatDate(data.date || data.appointment_date);
        const startTime = (data.startTime || data.start_time || "").trim();
        const endTime = (data.endTime || data.end_time || "").trim();
        const providerName = (data.providerName || data.provider_name || "").trim() || "Dr. Assigned";
        const rawProviderId = data.providerId ?? data.provider_id;
        const providerId = rawProviderId === undefined || rawProviderId === null || rawProviderId === "" ? null : Number(rawProviderId);
        const department = data.department || "General Medicine";
        const type = data.type || data.appointment_type || "Consultation";
        const status = data.status || "Scheduled";
        const reason = data.reason || data.reason_for_visit || "";
        const notes = data.notes || "";
        const lockNames = providerDateLockNames({ providerId, providerName, date });

        return withBookingTransaction(lockNames, async (connection) => {
            const [patients] = await connection.query("SELECT id FROM patients WHERE id = ?", [patientId]);
            if (patients.length === 0) {
                const error = new Error(`Patient with ID ${patientId} not found`);
                error.status = 404;
                throw error;
            }

            if (status !== "Cancelled") {
                const conflictQuery = appointmentConflict(date, providerName, providerId);
                const [existing] = await connection.query(conflictQuery.sql, conflictQuery.params);
                const conflict = existing.find((appointment) => isTimeOverlapping(startTime, endTime, appointment.start_time, appointment.end_time));
                if (conflict) {
                    const error = new Error(`Scheduling conflict: ${providerName} already has an appointment from ${conflict.start_time} to ${conflict.end_time} on ${date}.`);
                    error.status = 409;
                    throw error;
                }
            }

            let appointmentNumber = data.appointmentNumber || data.appointment_number;
            if (!appointmentNumber) {
                appointmentNumber = `APT-${Date.now()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
            }

            const [result] = await connection.query(`
                INSERT INTO appointments
                (appointment_number, patient_id, provider_id, provider_name, department, appointment_date, start_time, end_time, appointment_type, status, reason_for_visit, notes, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [appointmentNumber, patientId, providerId, providerName, department, date, startTime, endTime, type, status, reason, notes, creatorId]);

            const [rows] = await connection.query(appointmentDetailsSql, [result.insertId, result.insertId]);
            return this.mapRowToAppointment(rows[0]);
        });
    },

    /**
     * Update an appointment with conflict detection
     */
    async updateAppointment(id, data) {
        const current = await this.getAppointmentById(id);

        const date = formatDate(data.date || data.appointment_date || current.date);
        const startTime = (data.startTime || data.start_time || current.startTime).trim();
        const endTime = (data.endTime || data.end_time || current.endTime).trim();
        const providerName = (data.providerName || data.provider_name || current.providerName).trim();
        const rawProviderId = data.providerId !== undefined
            ? data.providerId
            : data.provider_name !== undefined || data.providerName !== undefined
                ? null
                : current.providerId;
        const providerId = rawProviderId === undefined || rawProviderId === null || rawProviderId === "" ? null : Number(rawProviderId);
        const department = data.department || current.department;
        const type = data.type || data.appointment_type || current.type;
        const status = data.status || current.status;
        const reason = data.reason !== undefined ? data.reason : current.reason;
        const notes = data.notes !== undefined ? data.notes : current.notes;
        if (!startTime || !endTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(endTime) || timeToMinutes(endTime) <= timeToMinutes(startTime)) {
            const error = new Error("end_time must be strictly after start_time and both values must use HH:MM format");
            error.status = 400;
            throw error;
        }

        const oldLocks = providerDateLockNames({ providerId: current.providerId, providerName: current.providerName, date: current.date });
        const targetLocks = providerDateLockNames({ providerId, providerName, date });

        return withBookingTransaction([...oldLocks, ...targetLocks], async (connection) => {
            const [currentRows] = await connection.query("SELECT * FROM appointments WHERE id = ? FOR UPDATE", [current.dbId]);
            if (!currentRows.length) {
                const error = new Error("Appointment not found");
                error.status = 404;
                throw error;
            }
            const lockedCurrent = currentRows[0];
            const actualOldLocks = providerDateLockNames({
                providerId: lockedCurrent.provider_id,
                providerName: lockedCurrent.provider_name,
                date: formatDate(lockedCurrent.appointment_date)
            });
            if (!actualOldLocks.every((lockName) => oldLocks.includes(lockName))) {
                const error = new Error("This appointment changed while you were editing it. Reload it and try again.");
                error.status = 409;
                throw error;
            }

            if (status !== "Cancelled") {
                const conflictQuery = appointmentConflict(date, providerName, providerId, current.dbId);
                const [existing] = await connection.query(conflictQuery.sql, conflictQuery.params);
                const conflict = existing.find((appointment) => isTimeOverlapping(startTime, endTime, appointment.start_time, appointment.end_time));
                if (conflict) {
                    const error = new Error(`Scheduling conflict: ${providerName} already has an appointment from ${conflict.start_time} to ${conflict.end_time} on ${date}.`);
                    error.status = 409;
                    throw error;
                }
            }

            await connection.query(`
                UPDATE appointments
                SET appointment_date = ?, start_time = ?, end_time = ?, provider_name = ?, provider_id = ?,
                    department = ?, appointment_type = ?, status = ?, reason_for_visit = ?, notes = ?
                WHERE id = ?
            `, [date, startTime, endTime, providerName, providerId, department, type, status, reason, notes, current.dbId]);
            const [rows] = await connection.query(appointmentDetailsSql, [current.dbId, current.dbId]);
            return this.mapRowToAppointment(rows[0]);
        });
    },

    /**
     * Patch appointment status
     */
    async patchStatus(id, status) {
        const pool = db.promise();
        const current = await this.getAppointmentById(id);

        const validStatuses = [
            "Scheduled",
            "Confirmed",
            "Checked In",
            "In Progress",
            "Completed",
            "Cancelled",
            "No Show"
        ];

        if (!validStatuses.includes(status)) {
            const err = new Error(`Invalid status. Must be one of: ${validStatuses.join(", ")}`);
            err.status = 400;
            throw err;
        }

        await pool.query("UPDATE appointments SET status = ? WHERE id = ?", [status, current.dbId]);
        return await this.getAppointmentById(current.dbId);
    },

    /**
     * Delete appointment
     */
    async deleteAppointment(id) {
        const pool = db.promise();
        const current = await this.getAppointmentById(id);
        await pool.query("DELETE FROM appointments WHERE id = ?", [current.dbId]);
        return true;
    }
};

module.exports = appointmentService;
