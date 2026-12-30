const express = require("express");
const rateLimit = require("express-rate-limit");
const requireFreelancer = require("../middleware/requireFreelancer");
const {
  startRegistration,
  resendEmailCode,
  verifyEmailCode,
  login,
  logout,
  currentFreelancer,
  forgotPassword,
  resetPassword,
  getProfile,
  updateProfile,
  getPaymentQr,
  updatePaymentQr,
  deletePaymentQr,
  uploadProfileImage,
  getProfileImage,
  deleteProfileImage,
  changeFreelancerPassword,
  updateFreelancerNotificationPreferences
} = require("../controllers/freelancerAuthController");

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
router.post("/register/verify-email", otpLimiter, verifyEmailCode);
router.post("/register/resend-email", otpLimiter, resendEmailCode);
router.post("/forgot-password", passwordResetLimiter, forgotPassword);
router.post("/reset-password", passwordResetLimiter, resetPassword);
router.post("/login", loginLimiter, login);
router.post("/logout", logout);
router.get("/me", requireFreelancer, currentFreelancer);
router.get("/profile", requireFreelancer, getProfile);
router.patch("/profile", requireFreelancer, updateProfile);
router.get("/profile/payment-qr", requireFreelancer, getPaymentQr);
router.put(
  "/profile/payment-qr",
  requireFreelancer,
  express.raw({ type: ["image/png", "image/jpeg"], limit: "5mb" }),
  updatePaymentQr
);
router.delete("/profile/payment-qr", requireFreelancer, deletePaymentQr);
router.get("/profile/avatar", requireFreelancer, getProfileImage);
router.put(
  "/profile/avatar",
  requireFreelancer,
  express.raw({ type: ["image/png", "image/jpeg"], limit: "5mb" }),
  uploadProfileImage
);
router.delete("/profile/avatar", requireFreelancer, deleteProfileImage);
router.patch("/settings/password", requireFreelancer, changeFreelancerPassword);
router.patch("/settings/notifications", requireFreelancer, updateFreelancerNotificationPreferences);

module.exports = router;
