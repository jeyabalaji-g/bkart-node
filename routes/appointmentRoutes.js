const express = require("express");
const router = express.Router();
const appointmentController = require("../controllers/appointmentController");
const authMiddleware = require("../middleware/authMiddleware");
const { validate } = require("../middleware/validationMiddleware");
const {
    validateAppointment,
    validateAppointmentUpdate,
    validateAppointmentStatus,
    validateCalendarQuery
} = require("../validators/appointmentValidator");
const { sendError } = require("../utils/apiResponse");

const validateQuery = (validator) => (req, res, next) => {
    const errors = validator(req.query);
    if (errors.length) return sendError(res, "Validation Error", 400, errors);
    next();
};

// Calendar Route must be declared BEFORE /:id to prevent route shadowing
router.get("/calendar", authMiddleware, validateQuery(validateCalendarQuery), appointmentController.getCalendarAppointments);

// Standard CRUD
router.get("/", authMiddleware, appointmentController.getAppointments);
router.get("/:id", authMiddleware, appointmentController.getAppointmentById);
router.post("/", authMiddleware, validate(validateAppointment), appointmentController.createAppointment);
router.put("/:id", authMiddleware, validate((body) => validateAppointmentUpdate(body)), appointmentController.updateAppointment);
router.patch("/:id/status", authMiddleware, validate(validateAppointmentStatus), appointmentController.patchStatus);
router.delete("/:id", authMiddleware, appointmentController.deleteAppointment);

module.exports = router;
