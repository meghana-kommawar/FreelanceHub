const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();
const requireAdmin = require("../middleware/requireAdmin");
const {
  adminLogin,
  forgotPassword,
  resetPassword,
  getDashboardSummary,
  listManagedAccounts,
  listAccountApprovals,
  updateAccountApproval
} = require("../controllers/adminController");
const {
  getDashboardMetrics,
  listComplaints,
  updateComplaint,
  listFeedback,
  markFeedbackReviewed,
  listAdminNotifications,
  markAdminNotificationRead,
  getAdminSettings,
  updateAdminSettings,
  changeAdminPassword,
  logoutAdmin,
  updateAccountBlock,
  listBlockedAccounts,
  getAdminAnalytics
} = require("../controllers/adminOperationsController");

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many admin sign-in attempts. Please wait and try again."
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

router.post("/login", loginLimiter, adminLogin);
router.post("/forgot-password", passwordResetLimiter, forgotPassword);
router.post("/reset-password", passwordResetLimiter, resetPassword);
router.use(requireAdmin);
router.get("/dashboard", getDashboardSummary);
router.get("/dashboard/metrics", getDashboardMetrics);
router.get("/analytics", getAdminAnalytics);
router.get("/accounts/:type", listManagedAccounts);
router.get("/blocked-accounts", listBlockedAccounts);
router.patch("/accounts/:type/:accountId/block", updateAccountBlock);
router.get("/verification/accounts", listAccountApprovals);
router.patch(
  "/verification/accounts/:type/:accountId",
  updateAccountApproval
);
router.get("/complaints", listComplaints);
router.patch("/complaints/:type/:complaintId", updateComplaint);
router.get("/feedback", listFeedback);
router.patch("/feedback/:feedbackId/review", markFeedbackReviewed);
router.get("/notifications", listAdminNotifications);
router.patch("/notifications/:notificationId/read", markAdminNotificationRead);
router.get("/settings", getAdminSettings);
router.patch("/settings", updateAdminSettings);
router.post("/change-password", changeAdminPassword);
router.post("/logout", logoutAdmin);

module.exports = router;