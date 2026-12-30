
const express = require("express");
const rateLimit = require("express-rate-limit");
const requireClient = require("../middleware/requireClient");

const {
  startRegistration,
  resendEmailCode,
  verifyEmailCode,
  login,
  logout,
  currentClient,
  changeClientPassword,
  updateClientNotificationPreferences,
  forgotPassword,
  resetPassword
} = require("../controllers/clientAuthController");

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many sign-in attempts. Please wait and try again."
  }
});

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many verification requests. Please wait and try again."
  }
});

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many password recovery attempts. Please wait and try again."
  }
});

router.post("/register", otpLimiter, startRegistration);

router.post(
  "/register/verify-email",
  otpLimiter,
  verifyEmailCode
);

router.post(
  "/register/resend-email",
  otpLimiter,
  resendEmailCode
);

router.post("/login", loginLimiter, login);
router.post("/logout", logout);

router.get("/me", requireClient, currentClient);
router.patch("/settings/password", requireClient, changeClientPassword);
router.patch("/settings/notifications", requireClient, updateClientNotificationPreferences);

router.post("/forgot-password", passwordResetLimiter, forgotPassword);
router.post("/reset-password", passwordResetLimiter, resetPassword);

module.exports = router;
