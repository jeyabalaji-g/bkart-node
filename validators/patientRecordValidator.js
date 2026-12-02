const validDate = (value) => {
    if (value === null || value === "") return true;
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && value <= new Date().toISOString().slice(0, 10);
};
const validatePatientRecord = (data, partial = false) => {
    const errors = [];
    const required = ["firstName", "lastName", "phone"];
    for (const field of required) {
        if ((!partial || data[field] !== undefined) && (typeof data[field] !== "string" || !data[field].trim())) errors.push(`${field} is required`);
    }
    if (!partial && (typeof data.dob !== "string" || !data.dob)) errors.push("dob is required");
    if (data.phone !== undefined && !/^\+?[0-9().\s-]{7,20}$/.test(data.phone.trim())) errors.push("phone must be a valid phone number");
    if (data.email !== undefined && data.email !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.push("email must be a valid email address");
    if (data.dob !== undefined && data.dob !== "" && !validDate(data.dob)) errors.push("dob must be a valid date that is not in the future");
    return errors;
};
const validatePatientCreate = (data) => validatePatientRecord(data);
const validatePatientUpdate = (data) => Object.keys(data || {}).length ? validatePatientRecord(data, true) : ["At least one patient field is required"];
module.exports = { validatePatientCreate, validatePatientUpdate };
