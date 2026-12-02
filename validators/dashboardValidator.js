const validateDashboardQuery = (query) => {
    const errors = [];
    const ranges = ["today", "7days", "30days"];
    if (query.range !== undefined && !ranges.includes(query.range)) {
        errors.push("range must be one of: today, 7days, 30days");
    }
    if (query.provider !== undefined && (typeof query.provider !== "string" || query.provider.trim().length > 150)) {
        errors.push("provider must be a provider name up to 150 characters");
    }
    return errors;
};

module.exports = { validateDashboardQuery };
