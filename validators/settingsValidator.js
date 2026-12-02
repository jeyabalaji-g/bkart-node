const validatePracticeSettings = (data) => {
    const errors = [];
    const name = data.practiceName || data.practice_name;
    if (!name || name.trim() === "") {
        errors.push("practiceName is required");
    }
    return errors;
};

const validatePasswordChange = (data) => {
    const errors = [];
    if (!data.currentPassword) {
        errors.push("currentPassword is required");
    }
    if (!data.newPassword) {
        errors.push("newPassword is required");
    } else if (data.newPassword.length < 6) {
        errors.push("newPassword must be at least 6 characters");
    }
    return errors;
};

module.exports = {
    validatePracticeSettings,
    validatePasswordChange
};
