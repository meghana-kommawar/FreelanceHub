const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const Admin = require("../models/Admin");
const Client = require("../models/Client");
const Freelancer = require("../models/Freelancer");
const Project = require("../models/Project");
const Contract = require("../models/Contract");
const ClientComplaint = require("../models/ClientComplaint");
const FreelancerComplaint = require("../models/FreelancerComplaint");
const SiteFeedback = require("../models/SiteFeedback");
const AdminNotification = require("../models/AdminNotification");
const {
  createUserNotification,
  createAdminNotification
} = require("../services/notificationService");
const { validatePassword } = require("../utils/clientAuthUtils");

const ACCOUNT_MODELS = { clients: Client, freelancers: Freelancer };
const COMPLAINT_MODELS = {
  clients: { model: ClientComplaint, ownerField: "client", role: "client" },
  freelancers: { model: FreelancerComplaint, ownerField: "freelancer", role: "freelancer" }
};

function isValidId(value) {
  return mongoose.isValidObjectId(value);
}

async function getDashboardMetrics(_req, res) {
  try {
    const [
      clients,
      freelancers,
      blockedClients,
      blockedFreelancers,
      projects,
      contracts,
      clientComplaints,
      freelancerComplaints,
      feedback,
      complaintStatuses,
      feedbackRatings
    ] = await Promise.all([
      Client.countDocuments({}),
      Freelancer.countDocuments({}),
      Client.countDocuments({ isBlocked: true }),
      Freelancer.countDocuments({ isBlocked: true }),
      Project.countDocuments({}),
      Contract.countDocuments({}),
      ClientComplaint.countDocuments({}),
      FreelancerComplaint.countDocuments({}),
      SiteFeedback.countDocuments({}),
      Promise.all([ClientComplaint.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } }
      ]), FreelancerComplaint.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } }
      ])]),
      SiteFeedback.aggregate([
        { $group: { _id: "$rating", count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ])
    ]);
    const complaintCounts = { submitted: 0, reviewing: 0, resolved: 0 };
    for (const result of complaintStatuses.flat()) {
      complaintCounts[result._id] = (complaintCounts[result._id] || 0) + result.count;
    }
    const ratingCounts = Array.from({ length: 5 }, (_, index) => ({
      rating: index + 1,
      count: feedbackRatings.find((entry) => entry._id === index + 1)?.count || 0
    }));

    return res.status(200).json({
      success: true,
      metrics: {
        clients,
        freelancers,
        blockedAccounts: blockedClients + blockedFreelancers,
        projects,
        contracts,
        complaints: clientComplaints + freelancerComplaints,
        feedback,
        complaintStatuses: complaintCounts,
        feedbackRatings: ratingCounts
      }
    });
  } catch (error) {
    console.error("Admin dashboard metrics could not be loaded:", error.message || error);
    return res.status(500).json({
      success: false,
      message: "Dashboard metrics could not be loaded."
    });
  }
}

async function listComplaints(req, res) {
  const { type = "all", status = "all" } = req.query;
  if (!["all", "clients", "freelancers"].includes(type) ||
      !["all", "submitted", "reviewing", "resolved"].includes(status)) {
    return res.status(400).json({ success: false, message: "Choose a valid complaint filter." });
  }

  try {
    const entries = Object.entries(COMPLAINT_MODELS).filter(
      ([key]) => type === "all" || type === key
    );
    const results = await Promise.all(entries.map(async ([accountType, config]) => {
      const query = status === "all" ? {} : { status };
      const records = await config.model
        .find(query)
        .populate(config.ownerField, "name email")
        .sort({ createdAt: -1 })
        .limit(250)
        .lean();
      return records.map((record) => ({
        ...record,
        accountType,
        account: record[config.ownerField] || null
      }));
    }));

    return res.status(200).json({
      success: true,
      complaints: results.flat().sort(
        (left, right) => new Date(right.createdAt) - new Date(left.createdAt)
      )
    });
  } catch (error) {
    console.error("Admin complaints could not be loaded:", error.message || error);
    return res.status(500).json({ success: false, message: "Complaints could not be loaded." });
  }
}

async function updateComplaint(req, res) {
  const { type, complaintId } = req.params;
  const config = COMPLAINT_MODELS[type];
  const { status, adminResponse = "" } = req.body || {};
  const response = typeof adminResponse === "string" ? adminResponse.trim() : null;

  if (!config || !isValidId(complaintId)) {
    return res.status(400).json({ success: false, message: "Choose a valid complaint." });
  }
  if (!["submitted", "reviewing", "resolved"].includes(status) ||
      response === null || response.length > 2000) {
    return res.status(400).json({ success: false, message: "Provide a valid status and response." });
  }

  try {
    const complaint = await config.model.findByIdAndUpdate(
      complaintId,
      {
        $set: {
          status,
          adminResponse: response,
          reviewedAt: new Date(),
          reviewedBy: req.admin._id
        }
      },
      { new: true, runValidators: true }
    );
    if (!complaint) {
      return res.status(404).json({ success: false, message: "Complaint was not found." });
    }

    if (response) {
      await createUserNotification(req.app, config.role, complaint[config.ownerField], {
        title: "Complaint update",
        detail: response,
        type: "complaint_update",
        href: `/${config.role}/complaints`,
        metadata: { complaintId: String(complaint._id), status }
      });
    }

    return res.status(200).json({ success: true, complaint });
  } catch (error) {
    console.error("Admin complaint update failed:", error.message || error);
    return res.status(500).json({ success: false, message: "Complaint update could not be saved." });
  }
}

async function listFeedback(_req, res) {
  try {
    const feedback = await SiteFeedback.find({})
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    return res.status(200).json({ success: true, feedback });
  } catch (error) {
    console.error("Website feedback could not be loaded:", error.message || error);
    return res.status(500).json({ success: false, message: "Website feedback could not be loaded." });
  }
}

async function markFeedbackReviewed(req, res) {
  if (!isValidId(req.params.feedbackId)) {
    return res.status(400).json({ success: false, message: "Choose a valid feedback record." });
  }
  try {
    const feedback = await SiteFeedback.findByIdAndUpdate(
      req.params.feedbackId,
      { $set: { reviewedAt: new Date() } },
      { new: true, runValidators: true }
    );
    if (!feedback) {
      return res.status(404).json({ success: false, message: "Feedback was not found." });
    }
    return res.status(200).json({ success: true, feedback });
  } catch (error) {
    console.error("Feedback review state could not be saved:", error.message || error);
    return res.status(500).json({ success: false, message: "Feedback review state could not be saved." });
  }
}

async function listAdminNotifications(_req, res) {
  try {
    const notifications = await AdminNotification.find({})
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.status(200).json({ success: true, notifications });
  } catch (error) {
    console.error("Admin notifications could not be loaded:", error.message || error);
    return res.status(500).json({ success: false, message: "Notifications could not be loaded." });
  }
}

async function markAdminNotificationRead(req, res) {
  const isAll = req.params.notificationId === "all";
  if (!isAll && !isValidId(req.params.notificationId)) {
    return res.status(400).json({ success: false, message: "Choose a valid notification." });
  }
  try {
    if (isAll) {
      await AdminNotification.updateMany({ readAt: null }, { $set: { readAt: new Date() } });
      return res.status(200).json({ success: true });
    }
    const notification = await AdminNotification.findByIdAndUpdate(
      req.params.notificationId,
      { $set: { readAt: new Date() } },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification was not found." });
    }
    return res.status(200).json({ success: true, notification });
  } catch (error) {
    console.error("Admin notification could not be updated:", error.message || error);
    return res.status(500).json({ success: false, message: "Notification state could not be saved." });
  }
}

async function getAdminSettings(req, res) {
  return res.status(200).json({
    success: true,
    settings: {
      name: req.admin.name,
      email: req.admin.email,
      role: req.admin.role,
      notificationPreferences: req.admin.notificationPreferences
    }
  });
}

async function updateAdminSettings(req, res) {
  const { name, notificationPreferences } = req.body || {};
  const updates = {};
  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
      return res.status(400).json({ success: false, message: "Name must be between 1 and 100 characters." });
    }
    updates.name = name.trim();
  }
  if (notificationPreferences !== undefined) {
    const allowed = [
      "clientRegistration",
      "freelancerRegistration",
      "complaints",
      "feedback",
      "emailNotifications",
      "messages",
      "projectUpdates",
      "paymentConfirmations"
    ];
    if (!notificationPreferences || typeof notificationPreferences !== "object" ||
        Array.isArray(notificationPreferences) ||
        Object.keys(notificationPreferences).some((key) => !allowed.includes(key)) ||
        Object.values(notificationPreferences).some((value) => typeof value !== "boolean")) {
      return res.status(400).json({ success: false, message: "Notification preferences are invalid." });
    }
    for (const [key, value] of Object.entries(notificationPreferences)) {
      updates[`notificationPreferences.${key}`] = value;
    }
  }
  if (!Object.keys(updates).length) {
    return res.status(400).json({ success: false, message: "No settings were provided." });
  }
  try {
    const admin = await Admin.findByIdAndUpdate(
      req.admin._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select("name email role notificationPreferences");
    if (!admin) {
      return res.status(404).json({ success: false, message: "Administrator account was not found." });
    }
    return res.status(200).json({ success: true, settings: admin });
  } catch (error) {
    console.error("Admin settings could not be saved:", error.message || error);
    return res.status(500).json({ success: false, message: "Settings could not be saved." });
  }
}

async function changeAdminPassword(req, res) {
  const { currentPassword, newPassword } = req.body || {};
  const passwordError = validatePassword(newPassword);
  if (typeof currentPassword !== "string" || typeof newPassword !== "string" ||
      passwordError) {
    return res.status(400).json({
      success: false,
      message: typeof currentPassword !== "string"
        ? "Provide your current password."
        : passwordError
    });
  }
  try {
    const admin = await Admin.findById(req.admin._id);
    if (!admin) {
      return res.status(404).json({ success: false, message: "Administrator account was not found." });
    }
    if (!(await bcrypt.compare(currentPassword, admin.password))) {
      return res.status(400).json({ success: false, message: "Current password is incorrect." });
    }
    admin.password = await bcrypt.hash(newPassword, 12);
    admin.authVersion += 1;
    await admin.save();
    return res.status(200).json({ success: true, message: "Password changed. Sign in again with your new password." });
  } catch (error) {
    console.error("Admin password change failed:", error.message || error);
    return res.status(500).json({ success: false, message: "Password could not be changed." });
  }
}

async function logoutAdmin(req, res) {
  try {
    await Admin.updateOne({ _id: req.admin._id }, { $inc: { authVersion: 1 } });
    return res.status(200).json({ success: true, message: "Administrator signed out." });
  } catch (error) {
    console.error("Admin logout failed:", error.message || error);
    return res.status(500).json({ success: false, message: "Administrator could not be signed out." });
  }
}

async function updateAccountBlock(req, res) {
  const { type, accountId } = req.params;
  const Model = ACCOUNT_MODELS[type];
  const { isBlocked, reason = "" } = req.body || {};
  if (!Model || !isValidId(accountId)) {
    return res.status(400).json({ success: false, message: "Choose a valid account." });
  }
  if (typeof isBlocked !== "boolean" || typeof reason !== "string" || reason.length > 500) {
    return res.status(400).json({ success: false, message: "Provide a valid block state and reason." });
  }
  try {
    const account = await Model.findByIdAndUpdate(
      accountId,
      {
        $set: {
          isBlocked,
          blockedAt: isBlocked ? new Date() : null,
          blockReason: isBlocked ? reason.trim() : ""
        },
        $inc: { authVersion: 1 }
      },
      { new: true, runValidators: true }
    ).select("_id name email isBlocked blockedAt blockReason approvalStatus");
    if (!account) {
      return res.status(404).json({ success: false, message: "Account was not found." });
    }
    const role = type === "clients" ? "client" : "freelancer";
    await createUserNotification(req.app, role, account._id, {
      title: isBlocked ? "Account access suspended" : "Account access restored",
      detail: isBlocked
        ? reason.trim() || "An administrator temporarily suspended account access."
        : "An administrator restored your account access.",
      type: isBlocked ? "account_blocked" : "account_unblocked",
      href: `/${role}/dashboard`
    });
    return res.status(200).json({
      success: true,
      account,
      message: isBlocked ? "Account blocked." : "Account unblocked."
    });
  } catch (error) {
    console.error("Account block state could not be updated:", error.message || error);
    return res.status(500).json({ success: false, message: "Account access could not be updated." });
  }
}

async function listBlockedAccounts(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page || "1", 10) || 1);
  const limit = Math.max(1, Math.min(100, Number.parseInt(req.query.limit || "50", 10) || 50));
  const required = page * limit;
  try {
    const [clients, freelancers, clientTotal, freelancerTotal] = await Promise.all([
      Client.find({ isBlocked: true }).select("_id name email isBlocked blockedAt blockReason createdAt").sort({ createdAt: -1 }).limit(required).lean(),
      Freelancer.find({ isBlocked: true }).select("_id name email isBlocked blockedAt blockReason createdAt").sort({ createdAt: -1 }).limit(required).lean(),
      Client.countDocuments({ isBlocked: true }),
      Freelancer.countDocuments({ isBlocked: true })
    ]);
    const records = [
      ...clients.map((account) => ({ ...account, accountType: "clients" })),
      ...freelancers.map((account) => ({ ...account, accountType: "freelancers" }))
    ].sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt));
    const offset = (page - 1) * limit;
    const total = clientTotal + freelancerTotal;
    return res.status(200).json({
      success: true,
      accounts: records.slice(offset, offset + limit),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  } catch (error) {
    console.error("Blocked accounts could not be loaded:", error.message || error);
    return res.status(500).json({ success: false, message: "Blocked accounts could not be loaded." });
  }
}

async function getAdminAnalytics(req, res) {
  const requestedMonths = Number(req.query.months || 12);
  const months = Number.isInteger(requestedMonths)
    ? Math.max(1, Math.min(12, requestedMonths))
    : 12;
  const since = new Date();
  since.setMonth(since.getMonth() - (months - 1), 1);
  since.setHours(0, 0, 0, 0);
  try {
    const [clientTrend, freelancerTrend, projectTrend, contractTrend] = await Promise.all([
      Client.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]),
      Freelancer.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]),
      Project.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]),
      Contract.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ])
    ]);
    return res.status(200).json({
      success: true,
      trends: { clients: clientTrend, freelancers: freelancerTrend, projects: projectTrend, contracts: contractTrend }
    });
  } catch (error) {
    console.error("Admin analytics could not be loaded:", error.message || error);
    return res.status(500).json({ success: false, message: "Analytics could not be loaded." });
  }
}

async function submitSiteFeedback(req, res) {
  const body = req.body || {};
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const userType = body.userType;
  const category = body.category;
  const rating = Number(body.rating);
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!fullName || fullName.length > 100 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
      !["client", "freelancer", "visitor"].includes(userType) ||
      !["general", "website", "feature", "technical", "support", "other"].includes(category) ||
      !Number.isInteger(rating) || rating < 1 || rating > 5 ||
      message.length < 10 || message.length > 1000) {
    return res.status(400).json({ success: false, message: "Complete each feedback field with valid values." });
  }
  try {
    const feedback = await SiteFeedback.create({ fullName, email, userType, category, rating, message });
    await createAdminNotification(req.app, {
      title: "New website feedback",
      detail: `${fullName} submitted ${category} feedback (${rating}/5).`,
      type: "feedback",
      href: "/admin/feedback",
      metadata: { feedbackId: String(feedback._id), category, rating }
    });
    return res.status(201).json({ success: true, feedback: { id: feedback._id } });
  } catch (error) {
    console.error("Website feedback could not be saved:", error.message || error);
    return res.status(500).json({ success: false, message: "Feedback could not be submitted." });
  }
}

module.exports = {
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
  getAdminAnalytics,
  submitSiteFeedback
};
