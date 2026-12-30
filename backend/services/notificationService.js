const AdminNotification = require("../models/AdminNotification");
const UserNotification = require("../models/UserNotification");
const Admin = require("../models/Admin");
const Client = require("../models/Client");
const Freelancer = require("../models/Freelancer");
const emailService = require("./emailService");
const { logEmailDeliveryError } = require("../utils/clientAuthUtils");

async function createAdminNotification(app, notification) {
  if (!app || typeof app.get !== "function" || !app.get("io")) return null;
  try {
    const preferenceByType = {
      client_registration: "clientRegistration",
      freelancer_registration: "freelancerRegistration",
      complaint: "complaints",
      feedback: "feedback",
      message: "messages",
      project: "projectUpdates",
      payment: "paymentConfirmations"
    };
    const preference = preferenceByType[notification.type];
    if (preference) {
      const admin = await Admin.findOne({ role: "admin", isActive: true })
        .select(`notificationPreferences.${preference}`)
        .lean();
      if (admin?.notificationPreferences?.[preference] === false) return null;
    }
    const record = await AdminNotification.create(notification);
    app?.get("io")?.to("admins").emit("admin:notification", record.toObject());
    return record;
  } catch (error) {
    console.error("Admin notification could not be recorded:", error.message || error);
    return null;
  }
}

async function createUserNotification(app, recipientRole, recipient, notification) {
  if (!app || typeof app.get !== "function" || !app.get("io")) return null;
  try {
    if (recipientRole === "freelancer") {
      const freelancer = await Freelancer.findById(recipient)
        .select("email notificationPreferences")
        .lean();
      const preferenceByType = {
        message: "messages",
        new_message: "messages",
        application: "applicationUpdates",
        application_rejected: "applicationUpdates",
        invitation_response: "applicationUpdates",
        contract_plan: "applicationUpdates",
        contract_accepted: "applicationUpdates",
        task_assigned: "taskUpdates",
        task_submitted: "taskUpdates",
        task_approved: "taskUpdates",
        task_changes_requested: "taskUpdates",
        payment_submitted: "paymentNotifications",
        payment_sent: "paymentNotifications",
        payment_received: "paymentNotifications",
        payment_disputed: "paymentNotifications",
        review_received: "projectUpdates",
        relevant_project: "projectRecommendations"
      };
      const preference = preferenceByType[notification.type] || "projectUpdates";
      if (freelancer?.notificationPreferences?.[preference] === false) return null;
      if (freelancer?.email && freelancer.notificationPreferences?.emailNotifications !== false) {
        void emailService.sendNotificationEmail(freelancer.email, notification)
          .catch((error) => logEmailDeliveryError("Freelancer notification email delivery failed", freelancer.email, error));
      }
    } else if (recipientRole === "client") {
      const preferenceByType = {
        application: "projects",
        application_rejected: "projects",
        message: "messages",
        new_message: "messages",
        milestone_submitted: "projects",
        milestone_approved: "projects",
        task_submitted: "projects",
        task_approved: "projects",
        task_changes_requested: "projects",
        payment_submitted: "payments",
        payment_sent: "payments",
        payment_received: "payments",
        payment_disputed: "payments"
      };
      const preference = preferenceByType[notification.type];
      let client;
      if (preference) {
        client = await Client.findById(recipient)
          .select("email notificationPreferences")
          .lean();
        if (client?.notificationPreferences?.[preference] === false) return null;
      } else {
        client = await Client.findById(recipient)
          .select("email notificationPreferences")
          .lean();
      }
      if (client?.email && client.notificationPreferences?.email !== false) {
        void emailService.sendNotificationEmail(client.email, notification)
          .catch((error) => logEmailDeliveryError("Account notification email delivery failed", client.email, error));
      }
    }
    const record = await UserNotification.create({
      recipientRole,
      recipient,
      ...notification
    });
    app?.get("io")?.to(`${recipientRole}:${recipient}`).emit("notification:new", record.toObject());
    return record;
  } catch (error) {
    console.error("User notification could not be recorded:", error.message || error);
    return null;
  }
}

module.exports = { createAdminNotification, createUserNotification };
