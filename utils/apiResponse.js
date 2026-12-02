/**
 * Standard API Response Utilities
 * Provides consistent response formats across the EHR backend
 */

const sendSuccess = (res, data = null, message = "Success", statusCode = 200, extra = {}) => {
    const payload = {
        success: true,
        message,
        ...extra
    };

    if (data !== null && data !== undefined) {
        payload.data = data;
    }

    return res.status(statusCode).json(payload);
};

const sendError = (res, message = "An error occurred", statusCode = 500, errors = null) => {
    const payload = {
        success: false,
        message
    };

    if (errors) {
        payload.errors = errors;
    }

    return res.status(statusCode).json(payload);
};

module.exports = {
    sendSuccess,
    sendError
};
