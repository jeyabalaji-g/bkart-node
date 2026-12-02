const { timeToMinutes } = require("../utils/dateUtils");

const VALID_STATUSES = [
    "Scheduled",
    "Confirmed",
    "Checked In",
    "In Progress",
    "Completed",
    "Cancelled",
    "No Show"
];

const validDate = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const validTime = (value) => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const validateAppointmentFields = (data, { partial = false } = {}) => {
    const errors = [];
    const patientId = data.patientId ?? data.patient_id;
    const date = data.date ?? data.appointment_date;
    const startTime = data.startTime ?? data.start_time;
    const endTime = data.endTime ?? data.end_time;
    const type = data.type ?? data.appointment_type;
    const status = data.status;

    if (!partial || patientId !== undefined) {
        if (!patientId) errors.push("patientId is required");
    }
    if (!partial || date !== undefined) {
        if (!date) errors.push("appointment_date is required");
        else if (!validDate(date)) errors.push("appointment_date must be a valid date (YYYY-MM-DD)");
    }
    if (!partial || startTime !== undefined) {
        if (!startTime) errors.push("start_time is required");
        else if (!validTime(startTime)) errors.push("start_time must be a valid time (HH:MM)");
    }
    if (!partial || endTime !== undefined) {
        if (!endTime) errors.push("end_time is required");
        else if (!validTime(endTime)) errors.push("end_time must be a valid time (HH:MM)");
    }
    if (startTime && endTime && validTime(startTime) && validTime(endTime) && timeToMinutes(endTime) <= timeToMinutes(startTime)) {
        errors.push("end_time must be strictly after start_time");
    }
    if (!partial || type !== undefined) {
        if (!type || typeof type !== "string" || !type.trim()) errors.push("appointment_type is required");
    }
    if (status !== undefined && !VALID_STATUSES.includes(status)) {
        errors.push(`status must be one of: ${VALID_STATUSES.join(", ")}`);
    }
    if (data.providerId !== undefined && data.providerId !== null && !Number.isInteger(Number(data.providerId))) {
        errors.push("providerId must be a valid user id");
    }
    if (data.providerName !== undefined && (typeof data.providerName !== "string" || data.providerName.trim().length > 150)) {
        errors.push("providerName must be a string up to 150 characters");
    }
    return errors;
};

const validateAppointment = (data) => validateAppointmentFields(data);
const validateAppointmentUpdate = (data) => {
    if (!data || Object.keys(data).length === 0) return ["At least one appointment field is required"];
    return validateAppointmentFields(data, { partial: true });
};

const validateAppointmentStatus = (data) => {
    if (!data?.status) return ["Status is required"];
    if (!VALID_STATUSES.includes(data.status)) return [`status must be one of: ${VALID_STATUSES.join(", ")}`];
    return [];
};

const validateCalendarQuery = (query) => {
    const errors = [];
    if (query.startDate !== undefined && !validDate(query.startDate)) errors.push("startDate must be a valid date (YYYY-MM-DD)");
    if (query.endDate !== undefined && !validDate(query.endDate)) errors.push("endDate must be a valid date (YYYY-MM-DD)");
    if (query.startDate && query.endDate && query.startDate > query.endDate) errors.push("startDate must be on or before endDate");
    for (const key of ["provider", "status", "type", "search"]) {
        if (query[key] !== undefined && (typeof query[key] !== "string" || query[key].length > 150)) {
            errors.push(`${key} must be a string up to 150 characters`);
        }
    }
    if (query.patientId !== undefined && query.patientId !== "" && (!/^\d+$/.test(String(query.patientId)) || Number(query.patientId) < 1)) errors.push("patientId must be a positive patient id");
    if (query.status && !VALID_STATUSES.includes(query.status)) errors.push(`status must be one of: ${VALID_STATUSES.join(", ")}`);
    return errors;
};

module.exports = {
    validateAppointment,
    validateAppointmentUpdate,
    validateAppointmentStatus,
    validateCalendarQuery,
    VALID_STATUSES
};
