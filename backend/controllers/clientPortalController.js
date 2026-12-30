const mongoose = require("mongoose");
const Client = require("../models/Client");
const ClientComplaint = require("../models/ClientComplaint");
const Contract = require("../models/Contract");
const Conversation = require("../models/Conversation");
const Freelancer = require("../models/Freelancer");
const Message = require("../models/Message");
const Project = require("../models/Project");
const Review = require("../models/Review");
const { createAdminNotification, createUserNotification } = require("../services/notificationService");
const UserNotification = require("../models/UserNotification");
const {
  normalizePhone,
  normalizeProfileUrl,
  toPublicClient
} = require("../utils/clientAuthUtils");

function sendError(res, context, error) {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "That phone number is already associated with an account."
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  console.error(`${context}:`, error.message || error);
  return res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again."
  });
}

async function listProjects(req, res) {
  try {
    const projects = await Project.find({ client: req.client.id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({ success: true, projects });
  } catch (error) {
    return sendError(res, "Client projects could not be loaded", error);
  }
}

async function getWorkspaceSummary(req, res, next) {
  try {
    const clientId = req.client.id;
    const since = new Date();
    since.setMonth(since.getMonth() - 11);
    since.setDate(1);
    since.setHours(0, 0, 0, 0);
    const [
      projects,
      activeProjects,
      applications,
      paidMilestones,
      recentProjects,
      recentApplications,
      upcomingDeadlines,
      unreadNotifications,
      projectMonthly,
      applicationMonthly,
      projectStatus,
      budgetStats,
      hiringStats
    ] = await Promise.all([
      Project.countDocuments({ client: clientId }),
      Project.countDocuments({ client: clientId, status: "open" }),
      Conversation.countDocuments({
        client: clientId,
        initiatedBy: "freelancer",
        applicationStatus: { $ne: "rejected" }
      }),
      Contract.aggregate([
        { $match: { client: new mongoose.Types.ObjectId(clientId) } },
        { $unwind: "$milestones" },
        { $match: { $or: [{ "milestones.paymentStatus": "paid" }, { "milestones.status": "paid" }] } },
        { $group: { _id: null, totalPaise: { $sum: "$milestones.amountPaise" } } }
      ]),
      Project.find({ client: clientId })
        .sort({ createdAt: -1 })
        .limit(5)
        .select("title category status budget deadline createdAt")
        .lean(),
      Conversation.find({
        client: clientId,
        initiatedBy: "freelancer",
        applicationStatus: { $ne: "rejected" }
      })
        .populate("project", "title")
        .populate("freelancer", "name")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      Project.find({
        client: clientId,
        deadline: { $gte: new Date() },
        status: { $in: ["open", "paused"] }
      })
        .sort({ deadline: 1 })
        .limit(5)
        .select("title status deadline")
        .lean(),
      UserNotification.countDocuments({
        recipientRole: "client",
        recipient: clientId,
        readAt: null
      }),
      Project.aggregate([
        { $match: { client: new mongoose.Types.ObjectId(clientId), createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]),
      Conversation.aggregate([
        { $match: { client: new mongoose.Types.ObjectId(clientId), createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]),
      Project.aggregate([
        { $match: { client: new mongoose.Types.ObjectId(clientId) } },
        { $group: { _id: "$status", count: { $sum: 1 } } }
      ]),
      Project.aggregate([
        { $match: { client: new mongoose.Types.ObjectId(clientId) } },
        { $group: {
          _id: null,
          totalBudget: { $sum: "$budget" },
          averageBudget: { $avg: "$budget" },
          largestBudget: { $max: "$budget" }
        } }
      ]),
      Contract.aggregate([
        { $match: { client: new mongoose.Types.ObjectId(clientId) } },
        { $group: {
          _id: "$status",
          count: { $sum: 1 }
        } }
      ])
    ]);
    return res.status(200).json({
      success: true,
      summary: {
        projects,
        activeProjects,
        applications,
        totalPaidPaise: paidMilestones[0]?.totalPaise || 0,
        recentProjects,
        recentApplications: recentApplications.map((item) => ({
          _id: String(item._id),
          project: item.project,
          freelancer: item.freelancer,
          proposalAmount: item.proposalAmount,
          applicationStatus: item.applicationStatus || "pending",
          createdAt: item.createdAt
        })),
        upcomingDeadlines,
        unreadNotifications,
        analytics: {
          projectMonthly,
          applicationMonthly,
          projectStatus,
          budgetStats: budgetStats[0] || { totalBudget: 0, averageBudget: 0, largestBudget: 0 },
          hiringStats
        }
      }
    });
  } catch (error) {
    return next(error);
  }
}

async function createProject(req, res) {
  const body = req.body || {};
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const category =
    typeof body.category === "string" ? body.category.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const timeline =
    typeof body.timeline === "string" ? body.timeline.trim() : "";
  const budget = Number(body.budget);
  const minimumBudget = body.minimumBudget === undefined ? budget : Number(body.minimumBudget);
  const maximumBudget = body.maximumBudget === undefined ? budget : Number(body.maximumBudget);
  const requiredSkills =
    typeof body.requiredSkills === "string" ? body.requiredSkills.trim() : "";
  const deadlineText =
    typeof body.deadline === "string" ? body.deadline.trim() : "";
  const deadline = new Date(`${deadlineText}T00:00:00.000Z`);
  const experienceLevel = body.experienceLevel;
  const freelancerCount = Number(body.freelancerCount);
  const attachments = body.attachments === undefined ? [] : body.attachments;

  if (title.length < 5 || title.length > 120) {
    return res.status(400).json({
      success: false,
      message: "Project title must be between 5 and 120 characters."
    });
  }

  if (!category || category.length > 60) {
    return res.status(400).json({
      success: false,
      message: "Choose a project category."
    });
  }

  if (description.length < 30 || description.length > 5000) {
    return res.status(400).json({
      success: false,
      message: "Project details must be between 30 and 5,000 characters."
    });
  }

  if (
    !Number.isFinite(minimumBudget) ||
    !Number.isFinite(maximumBudget) ||
    minimumBudget < 1 ||
    maximumBudget < minimumBudget ||
    maximumBudget > 10000000 ||
    budget !== maximumBudget
  ) {
    return res.status(400).json({
      success: false,
      message: minimumBudget < 1 || maximumBudget < 1 || maximumBudget > 10000000
        ? "Enter a budget between ₹1 and ₹10,000,000."
        : "Enter a valid minimum and maximum budget range."
    });
  }

  if (!timeline || timeline.length > 100) {
    return res.status(400).json({
      success: false,
      message: "Enter an estimated project timeline."
    });
  }

  if (!requiredSkills || requiredSkills.length > 500) {
    return res.status(400).json({
      success: false,
      message: "List the required skills (up to 500 characters)."
    });
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(deadlineText) ||
    Number.isNaN(deadline.getTime()) ||
    deadline.toISOString().slice(0, 10) !== deadlineText ||
    deadlineText < new Date().toISOString().slice(0, 10)
  ) {
    return res.status(400).json({
      success: false,
      message: "Choose a valid project deadline that is today or later."
    });
  }

  if (!["beginner", "intermediate", "expert"].includes(experienceLevel)) {
    return res.status(400).json({
      success: false,
      message: "Choose a valid experience level."
    });
  }

  if (!Number.isInteger(freelancerCount) || freelancerCount < 1 || freelancerCount > 20) {
    return res.status(400).json({
      success: false,
      message: "Choose between 1 and 20 freelancers."
    });
  }

  if (
    !Array.isArray(attachments) ||
    attachments.length > 5 ||
    attachments.some((value) => {
      if (typeof value !== "string" || value.length > 2048) return true;
      try {
        return new URL(value).protocol !== "https:";
      } catch {
        return true;
      }
    })
  ) {
    return res.status(400).json({
      success: false,
      message: "Attachments must be up to 5 valid HTTPS document links."
    });
  }

  try {
    const project = await Project.create({
      client: req.client.id,
      title,
      category,
      description,
      budget,
      minimumBudget,
      maximumBudget,
      timeline,
      requiredSkills,
      deadline,
      experienceLevel,
      attachments,
      freelancerCount
    });
    await createAdminNotification(req.app, {
      title: "New project posted",
      detail: `${req.client.name} posted ${project.title}.`,
      type: "project",
      href: "/admin/analytics",
      metadata: { projectId: String(project._id), clientId: req.client.id }
    });
    const projectSkills = requiredSkills.split(",").map((skill) => skill.trim()).filter(Boolean);
    if (projectSkills.length && req.app?.get?.("io")) {
      const skillFilters = projectSkills.map((skill) => {
        const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return { skills: { $regex: escaped, $options: "i" } };
      });
      const relevantFreelancers = await Freelancer.find({
        approvalStatus: "approved",
        isBlocked: { $ne: true },
        $or: skillFilters
      }).select("_id").limit(50).lean();
      await Promise.all(relevantFreelancers.map((freelancer) => createUserNotification(req.app, "freelancer", freelancer._id, {
        title: "A new project may match your skills",
        detail: `${project.title} lists skills from your profile.`,
        type: "relevant_project",
        href: "/freelancer/find-projects?tab=all",
        metadata: { projectId: String(project._id) }
      })));
    }

    return res.status(201).json({
      success: true,
      project,
      message: "Your project is live."
    });
  } catch (error) {
    return sendError(res, "Client project could not be created", error);
  }
}

async function updateProject(req, res, next) {
  const { projectId } = req.params;
  const body = req.body || {};
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const description = typeof body.description === "string" ? body.description.trim() : "";
  const timeline = typeof body.timeline === "string" ? body.timeline.trim() : "";
  const minimumBudget = Number(body.minimumBudget);
  const maximumBudget = Number(body.maximumBudget);
  const requiredSkills = typeof body.requiredSkills === "string" ? body.requiredSkills.trim() : "";
  const deadlineText = typeof body.deadline === "string" ? body.deadline.trim() : "";
  const deadline = new Date(`${deadlineText}T00:00:00.000Z`);
  const experienceLevel = body.experienceLevel;
  const freelancerCount = Number(body.freelancerCount);
  const attachments = body.attachments;

  if (!mongoose.isValidObjectId(projectId)) {
    return res.status(400).json({ success: false, message: "Project was not found." });
  }
  if (title.length < 5 || title.length > 120 || !category || category.length > 60) {
    return res.status(400).json({ success: false, message: "Enter a valid project title and category." });
  }
  if (description.length < 30 || description.length > 5000 || !timeline || timeline.length > 100) {
    return res.status(400).json({ success: false, message: "Enter valid project details and an estimated timeline." });
  }
  if (
    !Number.isInteger(minimumBudget) ||
    !Number.isInteger(maximumBudget) ||
    minimumBudget < 1 ||
    maximumBudget < minimumBudget ||
    maximumBudget > 10000000
  ) {
    return res.status(400).json({ success: false, message: "Enter a valid budget range between ₹1 and ₹10,000,000." });
  }
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(deadlineText) ||
    Number.isNaN(deadline.getTime()) ||
    deadline.toISOString().slice(0, 10) !== deadlineText ||
    deadlineText < new Date().toISOString().slice(0, 10)
  ) {
    return res.status(400).json({ success: false, message: "Choose a valid project deadline that is today or later." });
  }
  if (
    !requiredSkills ||
    requiredSkills.length > 500 ||
    !["beginner", "intermediate", "expert"].includes(experienceLevel) ||
    !Number.isInteger(freelancerCount) ||
    freelancerCount < 1 ||
    freelancerCount > 20
  ) {
    return res.status(400).json({ success: false, message: "Check the required skills, experience level, and number of freelancers." });
  }
  if (
    !Array.isArray(attachments) ||
    attachments.length > 5 ||
    attachments.some((value) => {
      if (typeof value !== "string" || value.length > 2048) return true;
      try {
        return new URL(value).protocol !== "https:";
      } catch {
        return true;
      }
    })
  ) {
    return res.status(400).json({ success: false, message: "Use up to five valid HTTPS links for project attachments." });
  }

  try {
    const project = await Project.findOne({ _id: projectId, client: req.client.id });
    if (!project) {
      return res.status(404).json({ success: false, message: "Project was not found." });
    }
    if (project.status === "closed" || await Contract.exists({ project: project._id })) {
      return res.status(409).json({ success: false, message: "This project can no longer be edited." });
    }
    Object.assign(project, {
      title,
      category,
      description,
      budget: maximumBudget,
      minimumBudget,
      maximumBudget,
      timeline,
      requiredSkills,
      deadline,
      experienceLevel,
      freelancerCount,
      attachments
    });
    await project.save();
    return res.status(200).json({ success: true, project, message: "Project updated successfully." });
  } catch (error) {
    return sendError(res, "Client project could not be updated", error);
  }
}

async function startConversation(req, res, next) {
  const { projectId, freelancerId } = req.body || {};
  if (
    !mongoose.isValidObjectId(projectId) ||
    !mongoose.isValidObjectId(freelancerId)
  ) {
    return res.status(400).json({
      success: false,
      message: "Choose a valid project and freelancer."
    });
  }

  try {
    const [project, freelancer] = await Promise.all([
      Project.findOne({
        _id: projectId,
        client: req.client.id,
        status: "open"
      }).select("_id client"),
      Freelancer.findOne({
        _id: freelancerId,
        emailVerified: true,
        approvalStatus: "approved",
        isBlocked: { $ne: true }
      }).select("_id")
    ]);

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "An open project owned by your account was not found."
      });
    }
    if (!freelancer) {
      return res.status(404).json({
        success: false,
        message: "The approved freelancer profile was not found."
      });
    }

    let conversation = await Conversation.findOne({
      project: project._id,
      freelancer: freelancer._id
    });
    if (!conversation) {
      try {
        conversation = await Conversation.create({
          project: project._id,
          client: project.client,
          freelancer: freelancer._id,
          initiatedBy: "client"
        });
      } catch (error) {
        if (error.code !== 11000) throw error;
        conversation = await Conversation.findOne({
          project: project._id,
          freelancer: freelancer._id
        });
        if (!conversation) throw error;
      }
    }

    return res.status(200).json({
      success: true,
      conversationId: String(conversation._id),
      message: "Conversation started. Discuss the project and milestone plan."
    });
  } catch (error) {
    return next(error);
  }
}

async function updateProjectStatus(req, res) {
  const { projectId } = req.params;
  const { status } = req.body || {};

  if (!mongoose.isValidObjectId(projectId)) {
    return res.status(400).json({
      success: false,
      message: "Project was not found."
    });
  }

  if (!["open", "paused", "closed"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Choose a valid project status."
    });
  }

  try {
    const project = await Project.findOneAndUpdate(
      { _id: projectId, client: req.client.id },
      { $set: { status } },
      { returnDocument: "after", runValidators: true }
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project was not found."
      });
    }

    return res.status(200).json({ success: true, project });
  } catch (error) {
    return sendError(res, "Client project status could not be updated", error);
  }
}

async function listFreelancers(req, res) {
  const search =
    typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
  const category =
    typeof req.query.category === "string" ? req.query.category.trim().slice(0, 60) : "";
  const experienceRange = req.query.experienceRange;

  try {
    const query = {
      emailVerified: true,
      approvalStatus: "approved",
      isBlocked: { $ne: true }
    };
    const filters = [];
    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filters.push({ $or: [
        { name: { $regex: escapedSearch, $options: "i" } },
        { professionalTitle: { $regex: escapedSearch, $options: "i" } },
        { skills: { $regex: escapedSearch, $options: "i" } }
      ] });
    }
    if (category) {
      const escapedCategory = category.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filters.push({ $or: [
        { professionalTitle: { $regex: escapedCategory, $options: "i" } },
        { skills: { $regex: escapedCategory, $options: "i" } }
      ] });
    }
    if (experienceRange === "0-1") {
      query.experienceYears = { $gte: 0, $lte: 1 };
    } else if (experienceRange === "2-5") {
      query.experienceYears = { $gte: 2, $lte: 5 };
    } else if (experienceRange === "6-plus") {
      query.experienceYears = { $gte: 6 };
    }
    if (filters.length) query.$and = filters;

    const freelancers = await Freelancer.find(query)
      .select(
        "_id name skills professionalTitle professionalSummary experienceYears " +
        "portfolioUrl githubUrl linkedinUrl certifications workSamples location hourlyRate availability profileImageUpdatedAt createdAt"
      )
      .sort({ createdAt: -1 })
      .limit(24)
      .lean();
    const reviewSummaries = await Review.aggregate([
      { $match: { freelancer: { $in: freelancers.map(({ _id }) => _id) } } },
      {
        $group: {
          _id: "$freelancer",
          averageRating: { $avg: "$rating" },
          reviewCount: { $sum: 1 }
        }
      }
    ]);
    const ratingsByFreelancer = new Map(
      reviewSummaries.map((summary) => [String(summary._id), summary])
    );

    return res.status(200).json({
      success: true,
      freelancers: freelancers.map((freelancer) => {
        const summary = ratingsByFreelancer.get(String(freelancer._id));
        return {
          ...freelancer,
          averageRating: summary ? Math.round(summary.averageRating * 10) / 10 : null,
          reviewCount: summary?.reviewCount || 0
        };
      })
    });
  } catch (error) {
    return sendError(res, "Freelancer directory could not be loaded", error);
  }
}

async function uploadClientAvatar(req, res, next) {
  const image = req.body;
  const contentType = req.get("content-type");
  if (
    !Buffer.isBuffer(image) ||
    image.length === 0 ||
    image.length > 5 * 1024 * 1024 ||
    !["image/png", "image/jpeg"].includes(contentType)
  ) {
    return res.status(400).json({
      success: false,
      message: "Profile images must be PNG or JPEG files no larger than 5 MB."
    });
  }
  const isPng = image.length >= 8 &&
    image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isJpeg = image.length >= 3 &&
    image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
  if ((contentType === "image/png" && !isPng) || (contentType === "image/jpeg" && !isJpeg)) {
    return res.status(400).json({
      success: false,
      message: "The image contents do not match the selected PNG or JPEG file type."
    });
  }
  try {
    const client = await Client.findByIdAndUpdate(
      req.client.id,
      {
        $set: {
          avatarImage: image,
          avatarContentType: contentType,
          avatarUpdatedAt: new Date(),
          avatarUrl: ""
        }
      },
      { new: true }
    ).select("avatarUpdatedAt");
    if (!client) return res.status(404).json({ success: false, message: "Client account was not found." });
    return res.status(200).json({ success: true, avatarUpdatedAt: client.avatarUpdatedAt });
  } catch (error) {
    return next(error);
  }
}

async function getClientAvatar(req, res, next) {
  try {
    const client = await Client.findById(req.client.id).select("+avatarImage +avatarContentType");
    if (!client?.avatarImage || !client.avatarContentType) {
      return res.status(404).json({ success: false, message: "No profile image has been uploaded." });
    }
    res.set("Content-Type", client.avatarContentType);
    res.set("Cache-Control", "private, no-store");
    return res.status(200).send(Buffer.from(client.avatarImage));
  } catch (error) {
    return next(error);
  }
}

async function deleteClientAvatar(req, res, next) {
  try {
    const client = await Client.findByIdAndUpdate(
      req.client.id,
      {
        $set: {
          avatarImage: null,
          avatarContentType: "",
          avatarUpdatedAt: null,
          avatarUrl: ""
        }
      },
      { new: true }
    );
    if (!client) return res.status(404).json({ success: false, message: "Client account was not found." });
    return res.status(200).json({ success: true, message: "Profile image removed." });
  } catch (error) {
    return next(error);
  }
}

async function updateProfile(req, res) {
  const body = req.body || {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const phone = normalizePhone(body.phone);
  const githubUrl = normalizeProfileUrl(body.githubUrl, ["github.com"]);
  const linkedinUrl = normalizeProfileUrl(body.linkedinUrl, [
    "linkedin.com",
    "www.linkedin.com"
  ]);
  const location = typeof body.location === "string" ? body.location.trim() : "";
  const companyName = typeof body.companyName === "string" ? body.companyName.trim() : "";
  const companyDescription = typeof body.companyDescription === "string"
    ? body.companyDescription.trim()
    : "";
  const avatarUrl = typeof body.avatarUrl === "string" ? body.avatarUrl.trim() : "";
  let websiteUrl = "";
  if (typeof body.websiteUrl === "string" && body.websiteUrl.trim()) {
    try {
      const url = new URL(body.websiteUrl.trim());
      websiteUrl = url.protocol === "https:" && !url.username && !url.password
        ? url.toString()
        : null;
    } catch {
      websiteUrl = null;
    }

  }

  if (name.length < 2 || name.length > 100) {
    return res.status(400).json({
      success: false,
      message: "Name must be between 2 and 100 characters."
    });
  }

  if (!/^\+?[0-9]{7,15}$/.test(phone)) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid phone number."
    });
  }

  if (githubUrl === null) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid HTTPS GitHub profile URL."
    });
  }

  if (linkedinUrl === null) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid HTTPS LinkedIn profile URL."
    });
  }
  if (
    location.length > 120 ||
    companyName.length > 120 ||
    companyDescription.length > 2000 ||
    avatarUrl.length > 2048 ||
    (avatarUrl && !/^https:\/\//i.test(avatarUrl)) ||
    websiteUrl === null
  ) {
    return res.status(400).json({
      success: false,
      message: "Check the location, company details, website and secure profile image URL."
    });
  }

  try {
    const client = await Client.findByIdAndUpdate(
      req.client.id,
      {
        $set: {
          name,
          phone,
          githubUrl,
          linkedinUrl,
          location,
          companyName,
          companyDescription,
          websiteUrl,
          avatarUrl
        }
      },
      { returnDocument: "after", runValidators: true }
    ).select("_id name email phone githubUrl linkedinUrl location companyName companyDescription websiteUrl avatarUrl avatarUpdatedAt notificationPreferences emailVerified");

    if (!client) {
      return res.status(404).json({
        success: false,
        message: "Client account was not found."
      });
    }

    return res.status(200).json({
      success: true,
      client: toPublicClient(client),
      message: "Your profile has been updated."
    });
  } catch (error) {
    return sendError(res, "Client profile could not be updated", error);
  }
}

async function getFreelancerAvatar(req, res, next) {
  const { freelancerId } = req.params;
  if (!mongoose.isValidObjectId(freelancerId)) {
    return res.status(400).json({ success: false, message: "Freelancer profile was not found." });
  }
  try {
    const freelancer = await Freelancer.findOne({
      _id: freelancerId,
      emailVerified: true,
      approvalStatus: "approved",
      isBlocked: { $ne: true }
    }).select("+profileImage +profileImageContentType");
    if (!freelancer?.profileImage || !freelancer.profileImageContentType) {
      return res.status(404).json({ success: false, message: "No profile picture is available." });
    }
    res.set("Content-Type", freelancer.profileImageContentType);
    res.set("Cache-Control", "private, no-store");
    return res.status(200).send(Buffer.from(freelancer.profileImage));
  } catch (error) {
    return next(error);
  }
}

async function listContracts(req, res, next) {
  try {
    const contracts = await Contract.find({ client: req.client.id })
      .populate("project", "title category budget minimumBudget maximumBudget status deadline")
      .populate("freelancer", "name paymentQrUploadedAt profileImageUpdatedAt")
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();
    return res.status(200).json({ success: true, contracts });
  } catch (error) {
    return next(error);
  }
}

async function listApplications(req, res, next) {
  try {
    const conversations = await Conversation.find({
      client: req.client.id,
      $or: [
        { initiatedBy: "freelancer" },
        { initiatedBy: "client", applicationStatus: "accepted" }
      ]
    })
      .populate("project", "title category budget status")
      .populate("freelancer", "name email skills professionalTitle linkedinUrl githubUrl profileImageUpdatedAt")
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();
    const contracts = await Contract.find({
      conversation: { $in: conversations.map((item) => item._id) }
    })
      .select("conversation status")
      .lean();
    const contractByConversation = new Map(
      contracts.map((contract) => [String(contract.conversation), contract])
    );
    return res.status(200).json({
      success: true,
      applications: conversations.filter((item) => item.project && item.freelancer).map((item) => ({
        _id: String(item._id),
        conversationId: String(item._id),
        project: item.project,
        freelancer: item.freelancer,
        proposalAmount: item.proposalAmount,
        proposalTimeline: item.proposalTimeline,
        coverLetter: item.coverLetter,
        status: contractByConversation.has(String(item._id))
          ? "contract sent"
          : item.applicationStatus || "interest sent",
        contractStatus: contractByConversation.get(String(item._id))?.status || null,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt
      }))
    });
  } catch (error) {
    return next(error);
  }
}

async function updateApplication(req, res, next) {
  const { conversationId } = req.params;
  const { status } = req.body || {};
  if (!mongoose.isValidObjectId(conversationId) || status !== "rejected") {
    return res.status(400).json({
      success: false,
      message: "Choose an application and a supported review status."
    });
  }
  try {
    const existingContract = await Contract.exists({ conversation: conversationId });
    if (existingContract) {
      return res.status(409).json({
        success: false,
        message: "An application with an active milestone plan cannot be rejected."
      });
    }
    const conversation = await Conversation.findOneAndUpdate(
      {
        _id: conversationId,
        client: req.client.id,
        initiatedBy: "freelancer",
        applicationStatus: { $ne: "accepted" }
      },
      { $set: { applicationStatus: "rejected" } },
      { new: true, runValidators: true }
    );
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Application was not found or already has a contract."
      });
    }
    await createUserNotification(req.app, "freelancer", conversation.freelancer, {
      title: "Application update",
      detail: "The client declined your project proposal.",
      type: "application_rejected",
      href: "/freelancer/applications",
      metadata: { conversationId: String(conversation._id) }
    });
    return res.status(200).json({ success: true, application: conversation });
  } catch (error) {
    return next(error);
  }
}

async function listReviews(req, res, next) {
  try {
    const reviews = await Review.find({ client: req.client.id })
      .populate("project", "title")
      .populate("freelancer", "name")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.status(200).json({
      success: true,
      reviews: reviews.map((review) => ({
        _id: String(review._id),
        contractId: String(review.contract),
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt,
        projectTitle: review.project?.title || "Project",
        freelancerName: review.freelancer?.name || "Freelancer"
      }))
    });
  } catch (error) {
    return next(error);
  }
}

async function listNotifications(req, res, next) {
  try {
    const [contracts, conversations, reviews] = await Promise.all([
      Contract.find({ client: req.client.id })
        .populate("project", "title")
        .sort({ updatedAt: -1 })
        .limit(50)
        .lean(),
      Conversation.find({ client: req.client.id })
        .select("_id project freelancer initiatedBy createdAt")
        .populate("project", "title")
        .populate("freelancer", "name")
        .lean(),
      Review.find({ client: req.client.id })
        .populate("project", "title")
        .sort({ createdAt: -1 })
        .limit(20)
        .lean()
    ]);
    const conversationById = new Map(
      conversations.map((item) => [String(item._id), item])
    );
    const conversationIds = conversations.map(({ _id }) => _id);
    const reviewedContractIds = new Set(reviews.map((review) => String(review.contract)));
    const messages = conversationIds.length
      ? await Message.find({
          conversation: { $in: conversationIds },
          senderRole: "freelancer"
        })
          .sort({ createdAt: -1 })
          .limit(30)
          .lean()
      : [];
    const notifications = [];

    for (const contract of contracts) {
      const title = contract.project?.title || "Project";
      if (
        contract.status === "completed" &&
        !reviewedContractIds.has(String(contract._id))
      ) {
        notifications.push({
          id: `${contract._id}-review-reminder`,
          title: "Rate your freelancer",
          detail: `${title}: share feedback about your completed project.`,
          createdAt: contract.updatedAt,
          href: "/client/hired"
        });
      }
      if (contract.status === "awaiting_freelancer") {
        notifications.push({
          id: `${contract._id}-plan`,
          title: "Milestone plan awaiting freelancer",
          detail: `${title}: waiting for the freelancer to accept your plan.`,
          createdAt: contract.updatedAt,
          href: `/client/messages?conversation=${contract.conversation}`
        });
      }
      if (contract.status === "payment_sent") {
        notifications.push({
          id: `${contract._id}-payment-sent`,
          title: "Payment marked as sent",
          detail: `${title}: waiting for the freelancer to confirm receipt.`,
          createdAt: contract.paymentSentAt || contract.updatedAt,
          href: "/client/payments"
        });
      }
      for (const milestone of contract.milestones) {
        const messagesByStatus = {
          in_progress: ["Milestone in progress", `${title}: ${milestone.title} is underway.`],
          submitted: ["Milestone ready for review", `${title}: review ${milestone.title} and approve or discuss it.`],
          approved: ["Milestone approved", `${title}: ${milestone.title} has been approved.`],
          payment_sent: ["Payment marked as sent", `${title}: the freelancer must confirm receipt.`],
          paid: ["Payment receipt confirmed", `${title}: payment for ${milestone.title} was confirmed.`]
        };
        const notification = messagesByStatus[milestone.status];
        if (notification) {
          notifications.push({
            id: `${milestone._id}-${milestone.status}`,
            title: notification[0],
            detail: notification[1],
            createdAt: milestone.updatedAt || contract.updatedAt,
            href: "/client/tasks"
          });
        }
      }
    }

    for (const conversation of conversations) {
      if (conversation.initiatedBy !== "freelancer") continue;
      notifications.push({
        id: `${conversation._id}-interest`,
        title: "A freelancer is interested in your project",
        detail: `${conversation.freelancer?.name || "A freelancer"} contacted you about ${conversation.project?.title || "a project"}.`,
        createdAt: conversation.createdAt,
        href: `/client/messages?conversation=${conversation._id}`
      });
    }

    for (const message of messages) {
      const conversation = conversationById.get(String(message.conversation));
      if (!conversation) continue;
      notifications.push({
        id: `${message._id}-message`,
        title: `New freelancer message · ${conversation.project?.title || "Project"}`,
        detail: message.text.slice(0, 140),
        createdAt: message.createdAt,
        href: `/client/messages?conversation=${conversation._id}`
      });
    }

    notifications.sort(
      (left, right) => new Date(right.createdAt) - new Date(left.createdAt)
    );
    return res.status(200).json({
      success: true,
      notifications: notifications.slice(0, 50)
    });
  } catch (error) {
    return next(error);
  }
}

async function listComplaints(req, res, next) {
  try {
    const complaints = await ClientComplaint.find({ client: req.client.id })
      .populate("project", "title")
      .populate("freelancer", "name")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return res.status(200).json({ success: true, complaints });
  } catch (error) {
    return next(error);
  }
}

async function createComplaint(req, res, next) {
  const subject =
    typeof req.body?.subject === "string" ? req.body.subject.trim() : "";
  const description =
    typeof req.body?.description === "string" ? req.body.description.trim() : "";
  const category = req.body?.category || "other";
  const projectId = req.body?.projectId || null;
  const freelancerId = req.body?.freelancerId || null;
  const attachments = req.body?.attachments === undefined ? [] : req.body.attachments;
  if (
    subject.length < 3 ||
    subject.length > 120 ||
    description.length < 10 ||
    description.length > 2000 ||
    ![
      "account", "project", "payment", "conduct", "other", "payment_issue",
      "project_delay", "freelancer_behaviour", "work_quality", "technical_problem"
    ].includes(category) ||
    (projectId && !mongoose.isValidObjectId(projectId)) ||
    (freelancerId && !mongoose.isValidObjectId(freelancerId)) ||
    !Array.isArray(attachments) ||
    attachments.length > 5 ||
    attachments.some((value) => {
      if (typeof value !== "string" || value.length > 2048) return true;
      try {
        return new URL(value).protocol !== "https:";
      } catch {
        return true;
      }
    })
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter a subject, category, and 10–2,000 character report."
    });
  }

  try {
    if (projectId && !(await Project.exists({ _id: projectId, client: req.client.id }))) {
      return res.status(404).json({ success: false, message: "Related project was not found." });
    }
    if (freelancerId) {
      const associated = await Contract.exists({
        client: req.client.id,
        freelancer: freelancerId,
        ...(projectId ? { project: projectId } : {})
      });
      if (!associated) {
        return res.status(404).json({
          success: false,
          message: "Choose a freelancer associated with your project or contract."
        });
      }
    }
    const complaint = await ClientComplaint.create({
      client: req.client.id,
      project: projectId,
      freelancer: freelancerId,
      subject,
      description,
      category,
      attachments
    });
    await createAdminNotification(req.app, {
      title: "New client complaint",
      detail: `${req.client.name} submitted: ${subject}`,
      type: "complaint",
      href: "/admin/complaints",
      metadata: { complaintId: String(complaint._id), accountType: "clients" }
    });
    return res.status(201).json({
      success: true,
      complaint,
      message: "Your report was submitted for review."
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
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
};
