const db = require("../config/db");
const { isTimeOverlapping, formatDate } = require("../utils/dateUtils");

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
    async getCalendarAppointments({ startDate, endDate, provider, status } = {}) {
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
            WHERE a.id = ? OR a.appointment_number = ?
            LIMIT 1
        `;

        const [rows] = await pool.query(sql, [id, id]);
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
        const pool = db.promise();

        // 1. Resolve Patient
        let patientId = data.patientId || data.patient_id;
        if (typeof patientId === "string" && patientId.startsWith("PAT-")) {
            patientId = parseInt(patientId.replace("PAT-", ""), 10);
        }
        patientId = parseInt(patientId, 10);

        const [patients] = await pool.query("SELECT id FROM patients WHERE id = ?", [patientId]);
        if (patients.length === 0) {
            const err = new Error(`Patient with ID ${patientId} not found`);
            err.status = 404;
            throw err;
        }

        const date = formatDate(data.date || data.appointment_date);
        const startTime = (data.startTime || data.start_time || "").trim();
        const endTime = (data.endTime || data.end_time || "").trim();
        const providerName = (data.providerName || data.provider_name || "").trim() || "Dr. Assigned";
        const providerId = data.providerId || data.provider_id || null;
        const department = data.department || "General Medicine";
        const type = data.type || data.appointment_type || "Consultation";
        const status = data.status || "Scheduled";
        const reason = data.reason || data.reason_for_visit || "";
        const notes = data.notes || "";

        // 2. Conflict Checking
        // Check for any non-cancelled appointment on the same date for the same provider
        const conflictSql = `
            SELECT * FROM appointments
            WHERE appointment_date = ?
            AND status != 'Cancelled'
            AND (provider_name = ? OR (provider_id IS NOT NULL AND provider_id = ?))
        `;
        const [existing] = await pool.query(conflictSql, [date, providerName, providerId]);

        const conflict = existing.find(a => isTimeOverlapping(startTime, endTime, a.start_time, a.end_time));
        if (conflict) {
            const err = new Error(
                `Scheduling Conflict: ${providerName} is already booked from ${conflict.start_time} to ${conflict.end_time} on ${date}.`
            );
            err.status = 409;
            throw err;
        }

        // 3. Generate unique appointment number
        let appointmentNumber = data.appointmentNumber || data.appointment_number;
        if (!appointmentNumber) {
            const [maxRows] = await pool.query("SELECT MAX(id) as maxId FROM appointments");
            const nextNum = 1000 + (maxRows[0].maxId || 0) + 1;
            appointmentNumber = `APT-${nextNum}`;
        }

        const insertSql = `
            INSERT INTO appointments
            (appointment_number, patient_id, provider_id, provider_name, department, appointment_date, start_time, end_time, appointment_type, status, reason_for_visit, notes, created_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        const [result] = await pool.query(insertSql, [
            appointmentNumber,
            patientId,
            providerId,
            providerName,
            department,
            date,
            startTime,
            endTime,
            type,
            status,
            reason,
            notes,
            creatorId
        ]);

        return await this.getAppointmentById(result.insertId);
    },

    /**
     * Update an appointment with conflict detection
     */
    async updateAppointment(id, data) {
        const pool = db.promise();
        const current = await this.getAppointmentById(id);

        const date = formatDate(data.date || data.appointment_date || current.date);
        const startTime = (data.startTime || data.start_time || current.startTime).trim();
        const endTime = (data.endTime || data.end_time || current.endTime).trim();
        const providerName = (data.providerName || data.provider_name || current.providerName).trim();
        const providerId = data.providerId !== undefined ? data.providerId : current.providerId;
        const department = data.department || current.department;
        const type = data.type || data.appointment_type || current.type;
        const status = data.status || current.status;
        const reason = data.reason !== undefined ? data.reason : current.reason;
        const notes = data.notes !== undefined ? data.notes : current.notes;

        // Check conflicts against OTHER non-cancelled appointments
        if (status !== "Cancelled") {
            const conflictSql = `
                SELECT * FROM appointments
                WHERE appointment_date = ?
                AND id != ?
                AND status != 'Cancelled'
                AND (provider_name = ? OR (provider_id IS NOT NULL AND provider_id = ?))
            `;
            const [existing] = await pool.query(conflictSql, [date, current.dbId, providerName, providerId]);

            const conflict = existing.find(a => isTimeOverlapping(startTime, endTime, a.start_time, a.end_time));
            if (conflict) {
                const err = new Error(
                    `Scheduling Conflict: ${providerName} is already booked from ${conflict.start_time} to ${conflict.end_time} on ${date}.`
                );
                err.status = 409;
                throw err;
            }
        }

        const updateSql = `
            UPDATE appointments
            SET 
                appointment_date = ?,
                start_time = ?,
                end_time = ?,
                provider_name = ?,
                provider_id = ?,
                department = ?,
                appointment_type = ?,
                status = ?,
                reason_for_visit = ?,
                notes = ?
            WHERE id = ?
        `;

        await pool.query(updateSql, [
            date,
            startTime,
            endTime,
            providerName,
            providerId,
            department,
            type,
            status,
            reason,
            notes,
            current.dbId
        ]);

        return await this.getAppointmentById(current.dbId);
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
