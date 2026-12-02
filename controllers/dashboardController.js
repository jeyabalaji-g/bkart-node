const dashboardService = require("../services/dashboardService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const getSummary = asyncHandler(async (req, res) => {
    const data = await dashboardService.getSummary({
        range: req.query.range || "today",
        provider: req.query.provider || ""
    });
    return sendSuccess(res, data, "Dashboard summary fetched successfully");
});

module.exports = { getSummary };
