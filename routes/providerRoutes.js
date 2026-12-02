const express = require("express");
const router = express.Router();
const controller = require("../controllers/providerController");
const authMiddleware = require("../middleware/authMiddleware");
const { requireAdmin } = require("../middleware/roleMiddleware");
const { validate } = require("../middleware/validationMiddleware");
const { validateProviderCreate, validateProviderUpdate, validateProviderQuery } = require("../validators/providerValidator");
const validateQuery = (req, res, next) => {
    const errors = validateProviderQuery(req.query);
    if (errors.length) return res.status(400).json({ success: false, message: "Validation Error", errors });
    return next();
};

router.use(authMiddleware);
router.get("/", validateQuery, controller.getProviders);
router.get("/:id", controller.getProvider);
router.post("/", requireAdmin, validate(validateProviderCreate), controller.createProvider);
router.put("/:id", requireAdmin, validate(validateProviderUpdate), controller.updateProvider);
router.patch("/:id/deactivate", requireAdmin, controller.deactivateProvider);
module.exports = router;
