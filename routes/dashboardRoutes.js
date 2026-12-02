const express = require("express");
const router = express.Router();
const dashboardController = require("../controllers/dashboardController");
const authMiddleware = require("../middleware/authMiddleware");
const { validateDashboardQuery } = require("../validators/dashboardValidator");

router.get("/summary", authMiddleware, (req, res, next) => {
    const errors = validateDashboardQuery(req.query);
    if (errors.length) return res.status(400).json({ success: false, message: "Validation Error", errors });
    next();
}, dashboardController.getSummary);

module.exports = router;
