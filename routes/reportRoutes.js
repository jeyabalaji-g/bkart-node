const express = require("express");
const router = express.Router();
const reportController = require("../controllers/reportController");
const authMiddleware = require("../middleware/authMiddleware");

// All report endpoints protected with authMiddleware
router.get("/overview", authMiddleware, reportController.getOverview);
router.get("/patients", authMiddleware, reportController.getPatientRegistrationReport);
router.get("/appointments/status", authMiddleware, reportController.getAppointmentStatusReport);
router.get("/appointments", authMiddleware, reportController.getAppointmentReport);
router.get("/revenue", authMiddleware, reportController.getRevenueReport);
router.get("/billing", authMiddleware, reportController.getBillingReport);
router.get("/outstanding-payments", authMiddleware, reportController.getOutstandingPaymentsReport);

module.exports = router;
