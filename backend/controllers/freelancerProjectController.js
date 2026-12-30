const Project = require("../models/Project");
const Client = require("../models/Client");
const Contract = require("../models/Contract");
const Conversation = require("../models/Conversation");
const mongoose = require("mongoose");
const { rankProjects } = require("../services/geminiMatchingService");
const { createAdminNotification, createUserNotification } = require("../services/notificationService");

async function getProjectMatches(req, res) {
  try {
    const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    const projects = await Project.find({
      status: "open",
      $or: [{ deadline: null }, { deadline: { $gte: today } }]
    })
      .select(
        "client title category description requiredSkills budget minimumBudget maximumBudget timeline deadline " +
        "experienceLevel attachments freelancerCount status createdAt"
      )
      .populate({ path: "client", select: "name isBlocked", match: { isBlocked: { $ne: true } } })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    const capacity = await Contract.aggregate([
      { $match: { project: { $in: projects.map((project) => project._id) }, status: { $ne: "cancelled" } } },
      { $group: { _id: "$project", count: { $sum: 1 } } }
    ]);
    const usedPositions = new Map(capacity.map((item) => [String(item._id), item.count]));
    const visibleProjects = projects
      .filter((project) => project.client)
      .map(({ client, ...project }) => ({
        ...project,
        client: { name: client.name || "Verified client" },
        positionsAvailable: Math.max(0, Number(project.freelancerCount || 1) - (usedPositions.get(String(project._id)) || 0))
      }))
      .filter((project) => project.positionsAvailable > 0);
    const matches = await rankProjects(req.freelancer, visibleProjects);
    return res.status(200).json({ success: true, matches });
  } catch (error) {
    if (error.code === "MATCHING_NOT_CONFIGURED") {
      return res.status(503).json({
        success: false,
        message: "AI project matching is not configured on this server."
      });
    }
    console.error("Freelancer project matches could not be calculated:", {
      status: error.providerStatus,
      providerMessage: error.providerMessage,
      message: error.message || String(error)
    });
    return res.status(502).json({
      success: false,
      message: "AI project matches are temporarily unavailable. Please try again."
    });
  }
}

async function listOpenProjects(req, res) {
  const search =
    typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
  const postedDays = Number(req.query.postedDays);

  try {
    const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    const query = {
      status: "open",
      $and: [
        { $or: [{ deadline: null }, { deadline: { $gte: today } }] }
      ]
    };
    if ([7, 30, 90].includes(postedDays)) {
      query.createdAt = { $gte: new Date(Date.now() - postedDays * 24 * 60 * 60 * 1000) };
    }
    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      query.$and.push({ $or: [
        { title: { $regex: escapedSearch, $options: "i" } },
        { category: { $regex: escapedSearch, $options: "i" } },
        { description: { $regex: escapedSearch, $options: "i" } },
        { requiredSkills: { $regex: escapedSearch, $options: "i" } }
      ] });
    }

    const projects = await Project.find(query)
      .select(
        "client title category description requiredSkills budget minimumBudget maximumBudget timeline deadline " +
        "experienceLevel attachments freelancerCount status createdAt"
      )
      .populate({ path: "client", select: "name isBlocked", match: { isBlocked: { $ne: true } } })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const capacity = await Contract.aggregate([
      { $match: { project: { $in: projects.map((project) => project._id) }, status: { $ne: "cancelled" } } },
      { $group: { _id: "$project", count: { $sum: 1 } } }
    ]);
    const usedPositions = new Map(capacity.map((item) => [String(item._id), item.count]));
    const activeProjects = projects
      .filter((project) => project.client)
      .map((project) => ({
        ...project,
        positionsAvailable: Math.max(0, Number(project.freelancerCount || 1) - (usedPositions.get(String(project._id)) || 0))
      }))
      .filter((project) => project.positionsAvailable > 0);

    const conversations = await Conversation.find({
      freelancer: req.freelancer.id,
      project: { $in: activeProjects.map((project) => project._id) }
    })
      .select("_id project")
      .lean();
    const conversationByProject = new Map(
      conversations.map((conversation) => [
        String(conversation.project),
        String(conversation._id)
      ])
    );

    return res.status(200).json({
      success: true,
      projects: activeProjects.map(({ client, ...project }) => ({
        ...project,
        client: { name: client.name || "Verified client" },
        conversationId: conversationByProject.get(String(project._id)) || null
      }))
    });
  } catch (error) {
    console.error("Open projects could not be loaded:", error.message || error);
    return res.status(500).json({
      success: false,
      message: "Projects could not be loaded. Please try again."
    });
  }
}

async function applyToProject(req, res) {
  const { projectId } = req.params;
  if (!mongoose.isValidObjectId(projectId)) {
    return res.status(400).json({
      success: false,
      message: "Project was not found."
    });
  }

  const body = req.body || {};
  const proposalAmount = Number(body.proposalAmount);
  const proposalTimeline = typeof body.proposalTimeline === "string"
    ? body.proposalTimeline.trim()
    : "";
  const coverLetter = typeof body.coverLetter === "string" ? body.coverLetter.trim() : "";
  if (!Number.isSafeInteger(proposalAmount) || proposalAmount < 100 || proposalAmount > 10000000 ||
      proposalTimeline.length < 2 || proposalTimeline.length > 120 ||
      coverLetter.length < 10 || coverLetter.length > 2000) {
    return res.status(400).json({
      success: false,
      message: "Provide a valid whole-rupee quote, timeline, and 10–2,000 character proposal."
    });
  }

  try {
    const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);
    const project = await Project.findOne({
      _id: projectId,
      status: "open",
      $or: [{ deadline: null }, { deadline: { $gte: today } }]
    })
      .select("_id client freelancerCount");
    if (!project) {
      return res.status(404).json({
        success: false,
        message: "This project is no longer open."
      });
    }
    const client = await Client.findOne({ _id: project.client, isBlocked: { $ne: true } }).select("_id");
    if (!client) {
      return res.status(404).json({
        success: false,
        message: "This project is no longer available."
      });
    }

    const existing = await Conversation.findOne({
      project: project._id,
      freelancer: req.freelancer.id
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "You already have an application or invitation for this project."
      });
    }

    const activeContracts = await Contract.countDocuments({
      project: project._id,
      status: { $ne: "cancelled" }
    });
    if (activeContracts >= Number(project.freelancerCount || 1)) {
      return res.status(409).json({
        success: false,
        message: "This project has no remaining hiring positions."
      });
    }

    let conversation;
    try {
        conversation = await Conversation.create({
          project: project._id,
          client: project.client,
          freelancer: req.freelancer.id,
          initiatedBy: "freelancer",
          applicationStatus: "pending",
          proposalAmount,
          proposalTimeline,
          coverLetter
        });
    } catch (error) {
        if (error.code !== 11000) {
          throw error;
        }
        return res.status(409).json({
          success: false,
          message: "You already have an application or invitation for this project."
        });
    }

    await Promise.all([
      createAdminNotification(req.app, {
        title: "New freelancer application",
        detail: `${req.freelancer.name} applied to a project.`,
        type: "application",
        href: "/admin/analytics",
        metadata: { projectId: String(project._id), freelancerId: req.freelancer.id }
      }),
      createUserNotification(req.app, "client", project.client, {
        title: "New freelancer application",
        detail: `${req.freelancer.name} submitted a proposal for your project.`,
        type: "application",
        href: `/client/applications?conversation=${conversation._id}`,
        metadata: { conversationId: String(conversation._id), projectId: String(project._id) }
      })
    ]);

    return res.status(200).json({
      success: true,
      conversationId: String(conversation._id),
      message: "Your application has been sent."
    });
  } catch (error) {
    console.error("Project acceptance could not be saved:", error.message || error);
    return res.status(500).json({
      success: false,
      message: "Project acceptance could not be saved. Please try again."
    });
  }
}

async function acceptProject(req, res) {
  const { projectId } = req.params;
  if (!mongoose.isValidObjectId(projectId)) {
    return res.status(400).json({ success: false, message: "Project was not found." });
  }
  try {
    const project = await Project.findOne({ _id: projectId, status: "open" }).select("_id client");
    if (!project) {
      return res.status(404).json({ success: false, message: "This project is no longer open." });
    }
    const conversation = await Conversation.findOneAndUpdate(
      { project: project._id, freelancer: req.freelancer.id },
      { $setOnInsert: { client: project.client, initiatedBy: "freelancer" } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    return res.status(200).json({
      success: true,
      conversationId: String(conversation._id),
      message: "Your interest has been sent. You can now message the client."
    });
  } catch (error) {
    if (error.code === 11000) {
      const conversation = await Conversation.findOne({
        project: projectId,
        freelancer: req.freelancer.id
      });
      if (conversation) {
        return res.status(200).json({
          success: true,
          conversationId: String(conversation._id),
          message: "Your interest has already been sent."
        });
      }
    }
    console.error("Project acceptance could not be saved:", error.message || error);
    return res.status(500).json({
      success: false,
      message: "Project acceptance could not be saved. Please try again."
    });
  }
}

module.exports = { listOpenProjects, acceptProject, applyToProject, getProjectMatches };
