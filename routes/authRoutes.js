const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const authMiddleware = require("../middleware/authMiddleware");

// Public login endpoint (preserved exactly)
router.post("/login", authController.login);

// Logout endpoint
router.post("/logout", authController.logout);

// Current user profile
router.get("/me", authMiddleware, authController.getCurrentUser);

module.exports = router;
