const express = require("express");
const router = express.Router();
const settingsController = require("../controllers/settingsController");
const authMiddleware = require("../middleware/authMiddleware");
const { validate } = require("../middleware/validationMiddleware");
const { validatePracticeSettings, validatePasswordChange } = require("../validators/settingsValidator");

router.get("/practice", authMiddleware, settingsController.getPracticeSettings);
router.put("/practice", authMiddleware, validate(validatePracticeSettings), settingsController.updatePracticeSettings);

router.get("/profile", authMiddleware, settingsController.getProfileSettings);
router.put("/profile", authMiddleware, settingsController.updateProfileSettings);

router.get("/appointments", authMiddleware, settingsController.getAppointmentSettings);
router.put("/appointments", authMiddleware, settingsController.updateAppointmentSettings);

router.get("/notifications", authMiddleware, settingsController.getNotificationSettings);
router.put("/notifications", authMiddleware, settingsController.updateNotificationSettings);

router.post("/security/change-password", authMiddleware, validate(validatePasswordChange), settingsController.changePassword);

module.exports = router;
