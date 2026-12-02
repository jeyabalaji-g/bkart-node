/**
 * Centralized Error Handling Middleware
 * Ensures graceful error responses and prevents sensitive credential exposure
 */
const errorMiddleware = (err, req, res, next) => {
    console.error(`[Error] ${req.method} ${req.originalUrl}:`, err.message);

    const statusCode = err.status || err.statusCode || 500;
    const response = {
        success: false,
        message: err.message || "Internal Server Error"
    };

    if (err.errors) {
        response.errors = err.errors;
    }

    if (process.env.NODE_ENV === "development" && err.stack) {
        response.stack = err.stack;
    }

    res.status(statusCode).json(response);
};

module.exports = errorMiddleware;
