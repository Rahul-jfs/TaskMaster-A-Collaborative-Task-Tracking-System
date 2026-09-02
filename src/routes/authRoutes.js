const router = require("express").Router();

const asyncHandler = require("../utils/asyncHandler");

const { authLimiter } = require("../middleware/rateLimiters");

const { requireAuth } = require("../middleware/auth");

const controller = require("../controllers/authController");

router.post("/register", authLimiter, asyncHandler(controller.register));

router.post("/login", authLimiter, asyncHandler(controller.login));

router.post("/refresh", asyncHandler(controller.refresh));

router.post("/logout", asyncHandler(controller.logout));

router.get("/me", requireAuth, asyncHandler(controller.getProfile));

router.patch("/me", requireAuth, asyncHandler(controller.updateProfile));

module.exports = router;
