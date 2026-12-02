const express = require("express");
const router = express.Router();
const appointmentController = require("../controllers/appointmentController");
const authMiddleware = require("../middleware/authMiddleware");
const { validate } = require("../middleware/validationMiddleware");
const { validateAppointment } = require("../validators/appointmentValidator");

// Calendar Route must be declared BEFORE /:id to prevent route shadowing
router.get("/calendar", authMiddleware, appointmentController.getCalendarAppointments);

// Standard CRUD
router.get("/", authMiddleware, appointmentController.getAppointments);
router.get("/:id", authMiddleware, appointmentController.getAppointmentById);
router.post("/", authMiddleware, validate(validateAppointment), appointmentController.createAppointment);
router.put("/:id", authMiddleware, appointmentController.updateAppointment);
router.patch("/:id/status", authMiddleware, appointmentController.patchStatus);
router.delete("/:id", authMiddleware, appointmentController.deleteAppointment);

module.exports = router;
