const express = require("express");
const router = express.Router();
const patientController = require("../controllers/patientController");
const authMiddleware = require("../middleware/authMiddleware");

// Existing frontend routes (preserved 100%)
router.get("/", authMiddleware, patientController.getPatients);
router.get("/all", authMiddleware, patientController.getAllPatients);
router.get("/byid/:id", authMiddleware, patientController.getPatientById);

// POST Add
router.post("/add", authMiddleware, patientController.addPatient);
router.post("/update/:id", authMiddleware, patientController.updatePatient);

// DELETE Delete
router.delete("/delete/:id", authMiddleware, patientController.deletePatient);

// Standard REST Aliases (Backward-compatible additions)
router.post("/", authMiddleware, patientController.addPatient);
router.get("/:id", authMiddleware, patientController.getPatientById);
router.put("/:id", authMiddleware, patientController.updatePatient);
router.delete("/:id", authMiddleware, patientController.deletePatient);

module.exports = router;
