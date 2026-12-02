const db = require("../config/db");
const bcrypt = require("bcrypt");

const settingsService = {
    /**
     * Practice Settings
     */
    async getPracticeSettings() {
        const pool = db.promise();
        const [rows] = await pool.query("SELECT * FROM practice_settings LIMIT 1");
        if (rows.length === 0) {
            return {
                practiceName: "BKart EHR Clinic",
                practiceEmail: "admin@example.com",
                phone: "+1 (202) 555-0199",
                address: "100 Example Street, Sample City",
                website: "https://example.com",
                timeZone: "UTC",
                licenseNumber: "DEMO-LICENSE-0001",
                taxId: "DEMO-TAX-ID"
            };
        }
        const r = rows[0];
        return {
            practiceName: r.practice_name,
            practiceEmail: r.practice_email,
            phone: r.phone,
            address: r.address,
            website: r.website,
            timeZone: r.time_zone,
            licenseNumber: r.license_number,
            taxId: r.tax_id
        };
    },

    async updatePracticeSettings(data) {
        const pool = db.promise();
        const practiceName = data.practiceName || data.practice_name;
        const practiceEmail = data.practiceEmail || data.practice_email;
        const phone = data.phone;
        const address = data.address;
        const website = data.website;
        const timeZone = data.timeZone || data.time_zone;
        const licenseNumber = data.licenseNumber || data.license_number;
        const taxId = data.taxId || data.tax_id;

        await pool.query(
            `UPDATE practice_settings 
            SET practice_name = COALESCE(?, practice_name),
                practice_email = COALESCE(?, practice_email),
                phone = COALESCE(?, phone),
                address = COALESCE(?, address),
                website = COALESCE(?, website),
                time_zone = COALESCE(?, time_zone),
                license_number = COALESCE(?, license_number),
                tax_id = COALESCE(?, tax_id)
            WHERE id = 1`,
            [practiceName, practiceEmail, phone, address, website, timeZone, licenseNumber, taxId]
        );

        return await this.getPracticeSettings();
    },

    /**
     * User Profile Settings (for authenticated user)
     */
    async getProfileSettings(userId) {
        const pool = db.promise();
        const [rows] = await pool.query(
            "SELECT us.*, u.name as user_name, u.email as user_email, u.role as user_role FROM users u LEFT JOIN user_settings us ON u.id = us.user_id WHERE u.id = ?",
            [userId]
        );

        if (rows.length === 0) {
            const err = new Error("User not found");
            err.status = 404;
            throw err;
        }

        const r = rows[0];
        return {
            fullName: r.full_name || r.user_name || "EHR Administrator",
            email: r.email || r.user_email,
            phone: r.phone || "+1 (202) 555-0111",
            role: r.role || r.user_role || "Medical Administrator",
            specialty: r.specialty || "Fictional Demo Specialty",
            department: r.department || "Demo Department",
            bio: r.bio || "Fictional profile for interface demonstrations."
        };
    },

    async updateProfileSettings(userId, data) {
        const pool = db.promise();
        const fullName = data.fullName || data.full_name;
        const email = data.email;
        const phone = data.phone;
        const role = data.role;
        const specialty = data.specialty;
        const department = data.department;
        const bio = data.bio;

        // Upsert user settings
        const [existing] = await pool.query("SELECT id FROM user_settings WHERE user_id = ?", [userId]);
        if (existing.length > 0) {
            await pool.query(
                `UPDATE user_settings
                SET full_name = COALESCE(?, full_name),
                    email = COALESCE(?, email),
                    phone = COALESCE(?, phone),
                    role = COALESCE(?, role),
                    specialty = COALESCE(?, specialty),
                    department = COALESCE(?, department),
                    bio = COALESCE(?, bio)
                WHERE user_id = ?`,
                [fullName, email, phone, role, specialty, department, bio, userId]
            );
        } else {
            await pool.query(
                `INSERT INTO user_settings (user_id, full_name, email, phone, role, specialty, department, bio)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [userId, fullName, email, phone, role, specialty, department, bio]
            );
        }

        // Also update name in users table if fullName is passed
        if (fullName) {
            await pool.query("UPDATE users SET name = ? WHERE id = ?", [fullName, userId]);
        }

        return await this.getProfileSettings(userId);
    },

    /**
     * Appointment Scheduling Settings
     */
    async getAppointmentSettings() {
        const pool = db.promise();
        const [rows] = await pool.query("SELECT * FROM appointment_settings LIMIT 1");
        if (rows.length === 0) {
            return {
                defaultDurationMinutes: 30,
                bufferTimeMinutes: 10,
                workingDays: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
                startTime: "08:00",
                endTime: "18:00",
                allowOnlineBooking: true,
                maxDailyAppointments: 24
            };
        }
        const r = rows[0];
        let workingDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
        try {
            if (r.working_days) workingDays = JSON.parse(r.working_days);
        } catch {}

        return {
            defaultDurationMinutes: r.default_duration_minutes,
            bufferTimeMinutes: r.buffer_time_minutes,
            workingDays,
            startTime: r.start_time,
            endTime: r.end_time,
            allowOnlineBooking: Boolean(r.allow_online_booking),
            maxDailyAppointments: r.max_daily_appointments
        };
    },

    async updateAppointmentSettings(data) {
        const pool = db.promise();
        const defaultDuration = data.defaultDurationMinutes || data.default_duration_minutes;
        const bufferTime = data.bufferTimeMinutes || data.buffer_time_minutes;
        const workingDays = data.workingDays ? JSON.stringify(data.workingDays) : null;
        const startTime = data.startTime || data.start_time;
        const endTime = data.endTime || data.end_time;
        const allowOnline = data.allowOnlineBooking !== undefined ? data.allowOnlineBooking : data.allow_online_booking;
        const maxDaily = data.maxDailyAppointments || data.max_daily_appointments;

        await pool.query(
            `UPDATE appointment_settings
            SET default_duration_minutes = COALESCE(?, default_duration_minutes),
                buffer_time_minutes = COALESCE(?, buffer_time_minutes),
                working_days = COALESCE(?, working_days),
                start_time = COALESCE(?, start_time),
                end_time = COALESCE(?, end_time),
                allow_online_booking = COALESCE(?, allow_online_booking),
                max_daily_appointments = COALESCE(?, max_daily_appointments)
            WHERE id = 1`,
            [defaultDuration, bufferTime, workingDays, startTime, endTime, allowOnline, maxDaily]
        );

        return await this.getAppointmentSettings();
    },

    /**
     * Notification Settings
     */
    async getNotificationSettings(userId) {
        const pool = db.promise();
        const [rows] = await pool.query("SELECT * FROM notification_settings WHERE user_id = ? OR id = 1 LIMIT 1", [userId]);
        if (rows.length === 0) {
            return {
                appointmentReminders: true,
                billingAlerts: true,
                patientCheckInAlerts: true,
                systemAnnouncements: true,
                emailNotifications: true,
                smsNotifications: false,
                dailyDigestEmail: true
            };
        }
        const r = rows[0];
        return {
            appointmentReminders: Boolean(r.appointment_reminders),
            billingAlerts: Boolean(r.billing_alerts),
            patientCheckInAlerts: Boolean(r.patient_check_in_alerts),
            systemAnnouncements: Boolean(r.system_announcements),
            emailNotifications: Boolean(r.email_notifications),
            smsNotifications: Boolean(r.sms_notifications),
            dailyDigestEmail: Boolean(r.daily_digest_email)
        };
    },

    async updateNotificationSettings(userId, data) {
        const pool = db.promise();
        const apptRem = data.appointmentReminders !== undefined ? data.appointmentReminders : data.appointment_reminders;
        const billAlert = data.billingAlerts !== undefined ? data.billingAlerts : data.billing_alerts;
        const checkinAlert = data.patientCheckInAlerts !== undefined ? data.patientCheckInAlerts : data.patient_check_in_alerts;
        const sysAnnounce = data.systemAnnouncements !== undefined ? data.systemAnnouncements : data.system_announcements;
        const emailNotif = data.emailNotifications !== undefined ? data.emailNotifications : data.email_notifications;
        const smsNotif = data.smsNotifications !== undefined ? data.smsNotifications : data.sms_notifications;
        const dailyDigest = data.dailyDigestEmail !== undefined ? data.dailyDigestEmail : data.daily_digest_email;

        await pool.query(
            `UPDATE notification_settings
            SET appointment_reminders = COALESCE(?, appointment_reminders),
                billing_alerts = COALESCE(?, billing_alerts),
                patient_check_in_alerts = COALESCE(?, patient_check_in_alerts),
                system_announcements = COALESCE(?, system_announcements),
                email_notifications = COALESCE(?, email_notifications),
                sms_notifications = COALESCE(?, sms_notifications),
                daily_digest_email = COALESCE(?, daily_digest_email)
            WHERE id = 1`,
            [apptRem, billAlert, checkinAlert, sysAnnounce, emailNotif, smsNotif, dailyDigest]
        );

        return await this.getNotificationSettings(userId);
    },

    /**
     * Security: Change Password
     */
    async changePassword(userId, currentPassword, newPassword) {
        const pool = db.promise();
        const [rows] = await pool.query("SELECT password FROM users WHERE id = ?", [userId]);
        if (rows.length === 0) {
            const err = new Error("User not found");
            err.status = 404;
            throw err;
        }

        const valid = await bcrypt.compare(currentPassword, rows[0].password);
        if (!valid) {
            const err = new Error("Current password does not match");
            err.status = 400;
            throw err;
        }

        const newHash = await bcrypt.hash(newPassword, 10);
        await pool.query("UPDATE users SET password = ? WHERE id = ?", [newHash, userId]);
        return true;
    }
};

module.exports = settingsService;
