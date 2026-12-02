const { PROVIDER_ROLES } = require("../services/providerService");
const validateProvider = (data, partial = false) => {
    const errors = [];
    for (const field of ["name", "email", "role"]) {
        if ((!partial || data[field] !== undefined) && (typeof data[field] !== "string" || !data[field].trim())) errors.push(`${field} is required`);
    }
    if (data.email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.push("email must be a valid email address");
    if (data.phone !== undefined && data.phone && !/^\+?[0-9().\s-]{7,20}$/.test(data.phone)) errors.push("phone must be a valid phone number");
    if (data.role !== undefined && !PROVIDER_ROLES.includes(data.role)) errors.push(`role must be one of: ${PROVIDER_ROLES.join(", ")}`);
    if (data.status !== undefined && !["Active", "Inactive"].includes(data.status)) errors.push("status must be Active or Inactive");
    if (!partial && (typeof data.password !== "string" || data.password.length < 8)) errors.push("password must be at least 8 characters");
    if (partial && data.password !== undefined && (typeof data.password !== "string" || data.password.length < 8)) errors.push("password must be at least 8 characters");
    return errors;
};
const validateProviderCreate = (data) => validateProvider(data);
const validateProviderUpdate = (data) => Object.keys(data || {}).length ? validateProvider(data, true) : ["At least one provider field is required"];
const validateProviderQuery = (query) => {
    const errors = [];
    if (query.search !== undefined && (typeof query.search !== "string" || query.search.length > 150)) errors.push("search must be a string up to 150 characters");
    if (query.status !== undefined && !["Active", "Inactive", "All"].includes(query.status)) errors.push("status must be Active, Inactive, or All");
    for (const key of ["page", "limit"]) if (query[key] !== undefined && (!/^\d+$/.test(String(query[key])) || Number(query[key]) < 1)) errors.push(`${key} must be a positive integer`);
    return errors;
};
module.exports = { validateProviderCreate, validateProviderUpdate, validateProviderQuery };
