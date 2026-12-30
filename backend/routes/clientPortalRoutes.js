const express = require("express");
const requireClient = require("../middleware/requireClient");
const {
  listProjects,
  getWorkspaceSummary,
  createProject,
  updateProject,
  startConversation,
  updateProjectStatus,
  listFreelancers,
  getFreelancerAvatar,
  updateProfile,
  uploadClientAvatar,
  getClientAvatar,
  deleteClientAvatar,
  listContracts,
  listApplications,
  updateApplication,
  listReviews,
  listNotifications,
  listComplaints,
  createComplaint
} = require("../controllers/clientPortalController");
const { getFreelancerMatches } = require("../controllers/matchingController");
const {
  listClientTasks,
  createClientTask,
  updateClientTaskReview
} = require("../controllers/taskController");
const {
  listUserNotifications,
  markUserNotificationRead
} = require("../controllers/userNotificationController");
const rateLimit = require("express-rate-limit");

const router = express.Router();
const matchingLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many AI match requests. Try again later."
  }
});
const complaintLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many reports submitted. Try again later."
  }
});

router.use(requireClient);
router.get("/projects", listProjects);
router.get("/workspace/summary", getWorkspaceSummary);
router.post("/projects", createProject);
router.patch("/projects/:projectId", updateProject);
router.post("/conversations", startConversation);
router.patch("/projects/:projectId/status", updateProjectStatus);
router.get("/freelancers", listFreelancers);
router.get("/freelancers/:freelancerId/avatar", getFreelancerAvatar);
router.get("/matches/:projectId", matchingLimiter, getFreelancerMatches);
router.patch("/profile", updateProfile);
router.get("/profile/avatar", getClientAvatar);
router.put("/profile/avatar", express.raw({ type: ["image/png", "image/jpeg"], limit: "5mb" }), uploadClientAvatar);
router.delete("/profile/avatar", deleteClientAvatar);
router.get("/workspace/contracts", listContracts);
router.get("/workspace/tasks", listClientTasks);
router.post("/workspace/tasks", createClientTask);
router.patch("/workspace/tasks/:taskId/review", updateClientTaskReview);
router.get("/workspace/applications", listApplications);
router.patch("/workspace/applications/:conversationId", updateApplication);
router.get("/workspace/reviews", listReviews);
router.get("/workspace/notifications", listNotifications);
router.get("/workspace/alerts", listUserNotifications);
router.patch("/workspace/alerts/:notificationId/read", markUserNotificationRead);
router.get("/workspace/complaints", listComplaints);
router.post("/workspace/complaints", complaintLimiter, createComplaint);

module.exports = router;
