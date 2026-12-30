const express = require("express");
const requireFreelancer = require("../middleware/requireFreelancer");
const {
  getWorkspaceSummary,
  listApplications,
  respondToInvitation,
  listContracts,
  listNotifications,
  listComplaints,
  createComplaint
} = require("../controllers/freelancerWorkspaceController");
const {
  listFreelancerTasks,
  updateFreelancerTask
} = require("../controllers/taskController");
const {
  listUserNotifications,
  markUserNotificationRead
} = require("../controllers/userNotificationController");

const router = express.Router();
router.use(requireFreelancer);
router.get("/summary", getWorkspaceSummary);
router.get("/applications", listApplications);
router.post("/invitations/:conversationId/respond", respondToInvitation);
router.get("/contracts", listContracts);
router.get("/tasks", listFreelancerTasks);
router.patch("/tasks/:taskId", updateFreelancerTask);
router.get("/notifications", listNotifications);
router.get("/alerts", listUserNotifications);
router.patch("/alerts/:notificationId/read", markUserNotificationRead);
router.get("/complaints", listComplaints);
router.post("/complaints", createComplaint);

module.exports = router;
