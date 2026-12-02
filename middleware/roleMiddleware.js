const { sendError } = require("../utils/apiResponse");

const requireAdmin = (req, res, next) => {
    const role = String(req.user?.role || "").trim().toLowerCase();
    if (!["admin", "administrator"].includes(role)) {
        return sendError(res, "Administrator access is required", 403);
    }
    return next();
};

module.exports = { requireAdmin };
