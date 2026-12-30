const mongoose = require("mongoose");
const Contract = require("../models/Contract");
const Conversation = require("../models/Conversation");
const FreelancerComplaint = require("../models/FreelancerComplaint");
const Message = require("../models/Message");
const Review = require("../models/Review");
const { createAdminNotification } = require("../services/notificationService");
const UserNotification = require("../models/UserNotification");

async function getWorkspaceSummary(req, res, next) {
  try {
    const freelancerId = req.freelancer.id;
    const since = new Date();
    since.setMonth(since.getMonth() - 11);
    since.setDate(1);
    since.setHours(0, 0, 0, 0);
    const [applications, contracts, unreadNotifications, applicationMonthly, earningsMonthly, reviews, workProgress, applicationOutcome] = await Promise.all([
      Conversation.countDocuments({
        freelancer: freelancerId,
        initiatedBy: "freelancer"
      }),
      Contract.find({ freelancer: freelancerId })
        .select("status milestones")
        .lean(),
      UserNotification.countDocuments({
        recipientRole: "freelancer",
        recipient: freelancerId,
        readAt: null
      }),
      Conversation.aggregate([
        { $match: { freelancer: new mongoose.Types.ObjectId(freelancerId), createdAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]),
      Contract.aggregate([
        { $match: { freelancer: new mongoose.Types.ObjectId(freelancerId) } },
        { $unwind: "$milestones" },
        { $match: { $or: [{ "milestones.paymentStatus": "paid" }, { "milestones.status": "paid" }] } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$milestones.updatedAt" } }, earningsPaise: { $sum: "$milestones.amountPaise" } } },
        { $sort: { _id: 1 } }
      ]),
      Review.aggregate([
        { $match: { freelancer: new mongoose.Types.ObjectId(freelancerId) } },
        { $group: { _id: null, averageRating: { $avg: "$rating" }, totalReviews: { $sum: 1 } } }
      ]),
      Contract.aggregate([
        { $match: { freelancer: new mongoose.Types.ObjectId(freelancerId) } },
        { $unwind: "$milestones" },
        { $group: { _id: "$milestones.status", count: { $sum: 1 } } }
      ]),
      Conversation.aggregate([
        { $match: { freelancer: new mongoose.Types.ObjectId(freelancerId) } },
        { $group: {
          _id: "$applicationStatus",
          count: { $sum: 1 }
        } }
      ])
    ]);
    const activeProjects = contracts.filter((contract) =>
      ["active", "payment_sent"].includes(contract.status)
    ).length;
    const completedProjects = contracts.filter((contract) => contract.status === "completed").length;
    const earningsPaise = contracts.reduce((total, contract) =>
      total + (contract.milestones || [])
        .filter((milestone) => milestone.paymentStatus === "paid" || milestone.status === "paid")
        .reduce((sum, milestone) => sum + Number(milestone.amountPaise || 0), 0), 0);
    return res.status(200).json({
      success: true,
      summary: {
        applications,
        contracts: contracts.length,
        activeProjects,
        completedProjects,
        earningsPaise,
        unreadNotifications,
        analytics: {
          applicationMonthly,
          earningsMonthly,
          applicationOutcome,
          workProgress,
          ratingStats: reviews[0] || { averageRating: 0, totalReviews: 0 }
        }
      }
    });
  } catch (error) {
    return next(error);
  }
}

function serializeContract(contract) {
  return {
    _id: String(contract._id),
    conversation: String(contract.conversation?._id || contract.conversation),
    project: contract.project,
    client: contract.client,
    status: contract.status,
    totalAmountPaise: contract.totalAmountPaise,
    paymentSentAt: contract.paymentSentAt,
    paymentReceivedAt: contract.paymentReceivedAt,
    milestones: contract.milestones.map((milestone) => ({
      _id: String(milestone._id),
      title: milestone.title,
      amountPaise: milestone.amountPaise,
      status: milestone.status,
      paymentStatus: milestone.paymentStatus,
      paymentReference: milestone.paymentReference,
      paymentScreenshotUrl: milestone.paymentScreenshotUrl,
      submissionNote: milestone.submissionNote,
      submittedAt: milestone.submittedAt,
      approvedAt: milestone.approvedAt
    })),
    updatedAt: contract.updatedAt,
    createdAt: contract.createdAt
  };
}

async function listApplications(req, res, next) {
  try {
    const conversations = await Conversation.find({ freelancer: req.freelancer.id })
      .populate("project", "title category budget status deadline description requiredSkills experienceLevel attachments")
      .populate("client", "name")
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();
    const contracts = await Contract.find({
      freelancer: req.freelancer.id,
      conversation: { $in: conversations.map((item) => item._id) }
    })
      .select("conversation status")
      .lean();
    const contractByConversation = new Map(
      contracts.map((contract) => [String(contract.conversation), contract])
    );

    return res.status(200).json({
      success: true,
      applications: conversations
        .filter((conversation) => conversation.project)
        .map((conversation) => {
          const contract = contractByConversation.get(String(conversation._id));
          const status = contract
            ? contract.status === "awaiting_freelancer"
              ? "plan awaiting your acceptance"
              : contract.status === "active"
                ? "hired"
                : contract.status
            : conversation.applicationStatus ||
              (conversation.initiatedBy === "client" ? "pending" : "interest sent");
          return {
            _id: String(conversation._id),
            conversationId: String(conversation._id),
            project: conversation.project,
            client: conversation.client,
            initiatedBy: conversation.initiatedBy,
            status,
            proposalAmount: conversation.proposalAmount,
            proposalTimeline: conversation.proposalTimeline,
            coverLetter: conversation.coverLetter,
            createdAt: conversation.createdAt,
            updatedAt: conversation.updatedAt
          };
        })
    });
  } catch (error) {
    return next(error);
  }
}

async function respondToInvitation(req, res, next) {
  const { conversationId } = req.params;
  const status = req.body?.status;
  if (!mongoose.isValidObjectId(conversationId) || !["accepted", "rejected"].includes(status)) {
    return res.status(400).json({ success: false, message: "Choose a valid invitation response." });
  }
  try {
    const conversation = await Conversation.findOne({
      _id: conversationId,
      freelancer: req.freelancer.id,
      initiatedBy: "client",
      $or: [{ applicationStatus: null }, { applicationStatus: "pending" }]
    }).populate("project", "title status");
    if (!conversation || !conversation.project || conversation.project.status !== "open") {
      return res.status(404).json({ success: false, message: "Invitation was not found or is no longer available." });
    }
    conversation.applicationStatus = status;
    await conversation.save();
    await createUserNotification(req.app, "client", conversation.client, {
      title: status === "accepted" ? "Freelancer accepted your invitation" : "Freelancer declined your invitation",
      detail: `${req.freelancer.name} ${status} your invitation for ${conversation.project.title}.`,
      type: "invitation_response",
      href: `/client/projects?tab=applications`,
      metadata: { conversationId: String(conversation._id), projectId: String(conversation.project._id) }
    });
    return res.status(200).json({ success: true, status: conversation.applicationStatus });
  } catch (error) {
    return next(error);
  }
}

async function listContracts(req, res, next) {
  try {
    const contracts = await Contract.find({ freelancer: req.freelancer.id })
      .populate("project", "title category description budget status deadline")
      .populate("client", "name")
      .sort({ updatedAt: -1 })
      .lean();
    return res.status(200).json({
      success: true,
      contracts: contracts.map(serializeContract)
    });
  } catch (error) {
    return next(error);
  }
}

async function listNotifications(req, res, next) {
  try {
    const preferences = req.freelancer.notificationPreferences || {};
    const [contracts, reviews, conversations] = await Promise.all([
      preferences.projectUpdates === false
        ? []
        : Contract.find({ freelancer: req.freelancer.id })
        .populate("project", "title")
        .sort({ updatedAt: -1 })
        .limit(30)
        .lean(),
      preferences.projectUpdates === false
        ? []
        : Review.find({ freelancer: req.freelancer.id })
        .populate("project", "title")
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      preferences.messages === false
        ? []
        : Conversation.find({ freelancer: req.freelancer.id })
          .select("_id project")
          .populate("project", "title")
          .lean()
    ]);

    const notifications = [];
    for (const contract of contracts) {
      const title = contract.project?.title || "Project";
      if (contract.status === "awaiting_freelancer") {
        notifications.push({
          id: `${contract._id}-plan`,
          title: "Milestone plan needs your review",
          detail: `${title}: accept the plan to get started.`,
          createdAt: contract.updatedAt,
          href: `/freelancer/messages?conversation=${contract.conversation}`
        });
      }
      if (contract.status === "payment_sent") {
        notifications.push({
          id: `${contract._id}-payment-sent`,
          title: "Client marked payment as sent",
          detail: `${title}: check your account and confirm receipt.`,
          createdAt: contract.paymentSentAt || contract.updatedAt,
          href: "/freelancer/tasks"
        });
      }
      for (const milestone of contract.milestones) {
        const messages = {
          in_progress: ["Milestone is ready", `${title}: you can begin work on ${milestone.title}.`],
          submitted: ["Milestone submitted", `${title}: your work is awaiting client review.`],
          approved: ["Milestone approved", `${title}: the client approved ${milestone.title}.`],
          paid: ["Payment receipt confirmed", `${title}: payment for ${milestone.title} was confirmed.`]
        };
        const notification = messages[milestone.status];
        if (notification) {
          notifications.push({
            id: `${milestone._id}-${milestone.status}`,
            title: notification[0],
            detail: notification[1],
            createdAt: milestone.updatedAt || contract.updatedAt,
            href: `/freelancer/tasks`
          });
        }
      }
    }
    if (conversations.length) {
      const conversationById = new Map(
        conversations.map((conversation) => [String(conversation._id), conversation])
      );
      const messages = await Message.find({
        conversation: { $in: conversations.map((conversation) => conversation._id) },
        senderRole: "client"
      })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean();
      for (const message of messages) {
        const conversation = conversationById.get(String(message.conversation));
        if (!conversation) continue;
        const projectTitle = conversation.project?.title || "Project";
        notifications.push({
          id: `${message._id}-message`,
          title: `New client message · ${projectTitle}`,
          detail: message.text.slice(0, 140),
          createdAt: message.createdAt,
          href: `/freelancer/messages?conversation=${conversation._id}`
        });
      }
    }
    for (const review of reviews) {
      notifications.push({
        id: `${review._id}-review`,
        title: "You received client feedback",
        detail: `${review.project?.title || "Project"}: ${review.rating}/5 stars.`,
        createdAt: review.createdAt,
        href: "/freelancer/reviews"
      });
    }

    notifications.sort(
      (left, right) => new Date(right.createdAt) - new Date(left.createdAt)
    );
    return res.status(200).json({
      success: true,
      notifications: notifications.slice(0, 30)
    });
  } catch (error) {
    return next(error);
  }
}

async function listComplaints(req, res, next) {
  try {
    const complaints = await FreelancerComplaint.find({
      freelancer: req.freelancer.id
    })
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
  const projectId = typeof req.body?.projectId === "string" && req.body.projectId
    ? req.body.projectId
    : null;
  const attachmentUrl = typeof req.body?.attachmentUrl === "string"
    ? req.body.attachmentUrl.trim()
    : "";
  if (attachmentUrl.length > 2048) {
    return res.status(400).json({ success: false, message: "Supporting attachment link must be 2,048 characters or fewer." });
  }
  let validAttachmentUrl = "";
  if (attachmentUrl) {
    try {
      const parsed = new URL(attachmentUrl);
      if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new Error("Invalid URL");
      validAttachmentUrl = parsed.toString();
    } catch {
      return res.status(400).json({ success: false, message: "Supporting attachment must be a secure HTTPS link." });
    }
  }
  if (
    subject.length < 3 ||
    subject.length > 120 ||
    description.length < 10 ||
    description.length > 2000 ||
    !["account", "project", "payment", "conduct", "technical", "other"].includes(category) ||
    (projectId && !mongoose.isValidObjectId(projectId))
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter a subject, category, and 10–2,000 character report."
    });
  }

  try {
    let project = null;
    let client = null;
    if (projectId) {
      const contract = await Contract.findOne({
        freelancer: req.freelancer.id,
        project: projectId
      }).select("project client");
      if (!contract) {
        return res.status(404).json({ success: false, message: "Choose a project you have been hired for." });
      }
      project = contract.project;
      client = contract.client;
    }
    const complaint = await FreelancerComplaint.create({
      freelancer: req.freelancer.id,
      client,
      project,
      attachmentUrl: validAttachmentUrl,
      subject,
      description,
      category
    });
    await createAdminNotification(req.app, {
      title: "New freelancer complaint",
      detail: `${req.freelancer.name} submitted: ${subject}`,
      type: "complaint",
      href: "/admin/complaints",
      metadata: { complaintId: String(complaint._id), accountType: "freelancers" }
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
  getWorkspaceSummary,
  listApplications,
  respondToInvitation,
  listContracts,
  listNotifications,
  listComplaints,
  createComplaint
};
