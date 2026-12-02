/**
 * Async Handler Middleware
 * Wraps async Express route handlers to automatically pass errors to Express error handler
 */

const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
