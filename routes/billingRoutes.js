const express = require("express");
const router = express.Router();
const billingController = require("../controllers/billingController");
const authMiddleware = require("../middleware/authMiddleware");
const { validate } = require("../middleware/validationMiddleware");
const { validateInvoice, validatePayment } = require("../validators/billingValidator");

// Global payments listing
router.get("/payments", authMiddleware, billingController.getAllPayments);

// Invoices CRUD & Payments
router.get("/invoices", authMiddleware, billingController.getInvoices);
router.post("/invoices", authMiddleware, validate(validateInvoice), billingController.createInvoice);
router.get("/invoices/:id", authMiddleware, billingController.getInvoiceById);
router.put("/invoices/:id", authMiddleware, billingController.updateInvoice);
router.patch("/invoices/:id/status", authMiddleware, billingController.patchStatus);
router.delete("/invoices/:id", authMiddleware, billingController.deleteInvoice);

// Invoice-specific payments
router.get("/invoices/:id/payments", authMiddleware, billingController.getInvoicePayments);
router.post("/invoices/:id/payments", authMiddleware, validate(validatePayment), billingController.addPayment);

module.exports = router;
