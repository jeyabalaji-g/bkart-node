const { timeToMinutes } = require("../utils/dateUtils");

const validateAppointment = (data) => {
    const errors = [];

    const patientId = data.patientId || data.patient_id;
    if (!patientId) {
        errors.push("patientId is required");
    }

    const date = data.date || data.appointment_date;
    if (!date) {
        errors.push("appointment_date is required");
    } else if (isNaN(new Date(date).getTime())) {
        errors.push("appointment_date must be a valid date (YYYY-MM-DD)");
    }

    const startTime = data.startTime || data.start_time;
    if (!startTime) {
        errors.push("start_time is required");
    }

    const endTime = data.endTime || data.end_time;
    if (!endTime) {
        errors.push("end_time is required");
    }

    if (startTime && endTime) {
        const sMins = timeToMinutes(startTime);
        const eMins = timeToMinutes(endTime);
        if (eMins <= sMins) {
            errors.push("end_time must be strictly after start_time");
        }
    }

    const type = data.type || data.appointment_type;
    if (!type) {
        errors.push("appointment_type is required");
    }

    const validStatuses = [
        "Scheduled",
        "Confirmed",
        "Checked In",
        "In Progress",
        "Completed",
        "Cancelled",
        "No Show"
    ];

    if (data.status && !validStatuses.includes(data.status)) {
        errors.push(`status must be one of: ${validStatuses.join(", ")}`);
    }

    return errors;
};

module.exports = {
    validateAppointment
};
