
const Admin = require("../models/Admin");
const Client = require("../models/Client");
const Freelancer = require("../models/Freelancer");
const Project = require("../models/Project");
const Contract = require("../models/Contract");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { getJwtSecret } = require("../utils/clientAuthUtils");
const { createPasswordResetHandlers } = require("./passwordResetController");
const { createUserNotification } = require("../services/notificationService");

const { forgotPassword, resetPassword } = createPasswordResetHandlers({
  Model: Admin,
  passwordField: "password",
  accountFilter: { isActive: true, role: "admin" }
});

const ACCOUNT_MODELS = {
  clients: {
    model: Client,
    fields: "_id name email phone githubUrl linkedinUrl approvalStatus emailVerified isBlocked blockedAt blockReason createdAt"
  },
  freelancers: {
    model: Freelancer,
    fields: "_id name email skills portfolioUrl githubUrl linkedinUrl location professionalTitle professionalSummary experienceYears certifications workSamples availability hourlyRate approvalStatus emailVerified isBlocked createdAt"
  }
};

async function getAccountDashboardData(model, role) {
  const pendingQuery = {
    emailVerified: true,
    $or: [
      { approvalStatus: "pending" },
      { approvalStatus: { $exists: false } }
    ]
  };
  const [total, approved, pending, rejected, recent] = await Promise.all([
    model.countDocuments({}),
    model.countDocuments({ emailVerified: true, approvalStatus: "approved" }),
    model.countDocuments(pendingQuery),
    model.countDocuments({ emailVerified: true, approvalStatus: "rejected" }),
    model
      .find({})
      .select("_id name email approvalStatus createdAt")
      .sort({ createdAt: -1 })
      .limit(8)
      .lean()
  ]);

  return {
    stats: { total, approved, pending, rejected },
    activities: recent.map((account) => ({
      id: `${role}-${account._id}`,
      type: role,
      title: role === "client" ? "Client registered" : "Freelancer registered",
      detail: account.name,
      status: account.approvalStatus || "pending",
      createdAt: account.createdAt,
      href: "/admin/verify-accounts"
    }))
  };
}

async function getDashboardSummary(_req, res) {
  try {
    const [clientData, freelancerData] = await Promise.all([
      getAccountDashboardData(Client, "client"),
      getAccountDashboardData(Freelancer, "freelancer")
    ]);
    const activities = [
      ...clientData.activities,
      ...freelancerData.activities
    ]
      .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
      .slice(0, 8);

    return res.status(200).json({
      success: true,
      summary: {
        clients: clientData.stats,
        freelancers: freelancerData.stats,
        pendingApprovals:
          clientData.stats.pending + freelancerData.stats.pending
      },
      activities
    });
  } catch (error) {
    console.error("Admin dashboard summary could not be loaded:", error.message || error);
    return res.status(500).json({
      success: false,
      message: "Dashboard information could not be loaded."
    });
  }
}

const adminLogin = async (req, res) => {
  try {
    const body = req.body || {};
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required."
      });
    }

    const admin = await Admin.findOne({ email });

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    if (!admin.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your admin account is inactive."
      });
    }

    const isMatch = await bcrypt.compare(password, admin.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    if (admin.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "This account does not have administrator access."
      });
    }

    const token = jwt.sign(
      {
        sub: String(admin._id),
        role: "admin",
        authVersion: admin.authVersion || 0
      },
      getJwtSecret(),
      { expiresIn: "1d", issuer: "freelancehub", algorithm: "HS256" }
    );

    return res.status(200).json({
      success: true,
      message: "Admin login successful.",
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role
      }
    });

  } catch (error) {
    console.error("Admin login failed:", error.message || error);
    res.status(500).json({
      success: false,
      message: "Admin sign-in failed. Please try again."
    });
  }
};

async function listAccountApprovals(req, res) {
  const { type, status = "pending" } = req.query;
  const accountConfig = ACCOUNT_MODELS[type];

  if (!accountConfig || !["pending", "approved", "rejected", "all"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Choose a valid account type and status."
    });
  }

  const query = { emailVerified: true };
  if (status === "pending") {
    query.$or = [
      { approvalStatus: "pending" },
      { approvalStatus: { $exists: false } }
    ];
  } else if (status !== "all") {
    query.approvalStatus = status;
  }

  try {
    const accounts = await accountConfig.model
      .find(query)
      .select(accountConfig.fields)
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    return res.status(200).json({
      success: true,
      accounts: accounts.map((account) => ({
        ...account,
        approvalStatus: account.approvalStatus || "pending"
      }))
    });
  } catch (error) {
    console.error("Account approval queue could not be loaded:", error.message || error);
    return res.status(500).json({
      success: false,
      message: "Account review requests could not be loaded."
    });
  }
}

async function listManagedAccounts(req, res) {
  const params = req.query || {};
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);
  const requestedLimit = Number.parseInt(params.limit || "50", 10) || 50;
  const limit = Math.max(1, Math.min(100, requestedLimit));
  const status = typeof params.status === "string" ? params.status : "all";
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const configs = {
    clients: {
      model: Client,
      fields: "_id name email phone githubUrl linkedinUrl approvalStatus emailVerified isBlocked blockedAt blockReason createdAt",
      countModel: Project,
      countKey: "client",
      countMatch: {}
    },
    freelancers: {
      model: Freelancer,
      fields: "_id name email phone skills professionalTitle professionalSummary experienceYears portfolioUrl githubUrl linkedinUrl location certifications workSamples availability hourlyRate approvalStatus emailVerified isBlocked blockedAt blockReason createdAt",
      countModel: Contract,
      countKey: "freelancer",
      countMatch: { status: { $in: ["active", "payment_sent", "completed"] } }
    }
  };
  const config = configs[req.params.type];
  if (!config) {
    return res.status(400).json({
      success: false,
      message: "Choose clients or freelancers."
    });
  }

  if (!["all", "approved", "pending", "rejected", "unverified", "blocked"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Choose a valid account status."
    });
  }

  try {
    const query = {};
    if (status === "blocked") query.isBlocked = true;
    if (status === "approved" || status === "rejected") query.approvalStatus = status;
    if (status === "pending") {
      query.emailVerified = true;
      query.$or = [
        { approvalStatus: "pending" },
        { approvalStatus: { $exists: false } }
      ];
    }
    if (status === "unverified") query.emailVerified = { $ne: true };
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      query.$and = [
        ...(query.$or ? [{ $or: query.$or }] : []),
        { $or: [
          { name: { $regex: escaped, $options: "i" } },
          { email: { $regex: escaped, $options: "i" } },
          { phone: { $regex: escaped, $options: "i" } },
          { skills: { $regex: escaped, $options: "i" } }
        ] }
      ];
      delete query.$or;
    }
    const accountsQuery = config.model
      .find(query)
      .select(config.fields)
      .sort({ createdAt: -1 });
    if (typeof accountsQuery.skip === "function") {
      accountsQuery.skip((page - 1) * limit);
    }
    const [accounts, total] = await Promise.all([
      accountsQuery.limit(limit).lean(),
      config.model.countDocuments(query)
    ]);
    const accountIds = accounts.map((account) => account._id);
    const projectCounts = accountIds.length
      ? await config.countModel.aggregate([
        { $match: { ...config.countMatch, [config.countKey]: { $in: accountIds } } },
        { $group: { _id: `$${config.countKey}`, projectCount: { $sum: 1 } } }
      ])
      : [];
    const countsByAccount = new Map(
      projectCounts.map((entry) => [String(entry._id), entry.projectCount])
    );

    return res.status(200).json({
      success: true,
      accounts: accounts.map((account) => ({
        ...account,
        approvalStatus: account.approvalStatus || "pending",
        projectCount: countsByAccount.get(String(account._id)) || 0
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  } catch (error) {
    console.error("Managed account directory could not be loaded:", error.message || error);
    return res.status(500).json({
      success: false,
      message: "Account details could not be loaded."
    });
  }
}

async function updateAccountApproval(req, res) {
  const { type, accountId } = req.params;
  const { status } = req.body || {};
  const accountConfig = ACCOUNT_MODELS[type];

  if (!accountConfig || !mongoose.isValidObjectId(accountId)) {
    return res.status(400).json({
      success: false,
      message: "Choose a valid account."
    });
  }

  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Account status must be approved or rejected."
    });
  }

  try {
    const account = await accountConfig.model.findOneAndUpdate(
      { _id: accountId, emailVerified: true },
      {
        $set: { approvalStatus: status },
        $inc: { authVersion: 1 }
      },
      { returnDocument: "after", runValidators: true }
    ).select(accountConfig.fields);

    if (!account) {
      return res.status(404).json({
        success: false,
        message: "Verified account was not found."
      });
    }

    await createUserNotification(req.app, type === "clients" ? "client" : "freelancer", account._id, {
      title: status === "approved" ? "Account approved" : "Account review update",
      detail: status === "approved"
        ? "Your account has been approved. You can now access your workspace."
        : "Your account was not approved. Contact support if you believe this is an error.",
      type: `account_${status}`,
      href: `/${type === "clients" ? "client" : "freelancer"}/dashboard`
    });

    return res.status(200).json({
      success: true,
      account,
      message: `Account ${status}.`
    });
  } catch (error) {
    console.error("Account approval could not be updated:", error.message || error);
    return res.status(500).json({
      success: false,
      message: "Account review could not be saved."
    });
  }
}

module.exports = {
  adminLogin,
  getDashboardSummary,
  listManagedAccounts,
  listAccountApprovals,
  updateAccountApproval,
  forgotPassword,
  resetPassword
};
