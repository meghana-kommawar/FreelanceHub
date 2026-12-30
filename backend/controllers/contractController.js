const crypto = require("crypto");
const mongoose = require("mongoose");
const Contract = require("../models/Contract");
const Conversation = require("../models/Conversation");
const Freelancer = require("../models/Freelancer");
const Project = require("../models/Project");
const PaymentTransaction = require("../models/PaymentTransaction");
const Review = require("../models/Review");
const { createUserNotification } = require("../services/notificationService");

const objectIdIsValid = (value) => mongoose.isValidObjectId(value);

function serializeContract(contract, review = null) {
  if (!contract) return null;
  return {
    _id: String(contract._id),
    conversation: String(contract.conversation),
    project: contract.project,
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
      paymentNote: milestone.paymentNote,
      paymentScreenshotUrl: milestone.paymentScreenshotUrl,
      submissionNote: milestone.submissionNote,
      submittedAt: milestone.submittedAt,
      approvedAt: milestone.approvedAt
    })),
    review: review
      ? {
          rating: review.rating,
          comment: review.comment,
          createdAt: review.createdAt
        }
      : null
  };
}

function isFinalMilestoneSubmitted(contract) {
  const milestones = contract?.milestones || [];
  return (
    milestones.length > 0 &&
    milestones[milestones.length - 1].status === "submitted" &&
    milestones.slice(0, -1).every((milestone) => milestone.status === "approved")
  );
}

async function getConversationContract(req, res, next) {
  const { conversationId } = req.params;
  if (!objectIdIsValid(conversationId)) {
    return res.status(400).json({
      success: false,
      message: "Conversation was not found."
    });
  }

  try {
    const conversation = await Conversation.findOne({
      _id: conversationId,
      [req.account.role]: req.account.id
    })
      .populate("project", "title budget")
      .lean();
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation was not found."
      });
    }

    const contract = await Contract.findOne({ conversation: conversation._id }).lean();
    const review = contract
      ? await Review.findOne({ contract: contract._id }).lean()
      : null;
    return res.status(200).json({
      success: true,
      contract: contract
        ? serializeContract(
            { ...contract, project: conversation.project },
            review
          )
        : null,
      project: conversation.project
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "That transaction reference has already been used."
      });
    }
    return next(error);
  }
}

async function createContract(req, res, next) {
  const { conversationId } = req.params;
  if (!objectIdIsValid(conversationId)) {
    return res.status(400).json({
      success: false,
      message: "Conversation was not found."
    });
  }

  const legacyMilestones = req.body?.milestones;
  const legacyAmount = Array.isArray(legacyMilestones)
    ? legacyMilestones.reduce((total, item) => total + Number(item?.amount || 0), 0)
    : null;
  const contractAmount = Number(req.body?.contractAmount ?? legacyAmount);
  if (
    !Number.isSafeInteger(contractAmount) ||
    contractAmount < 334 ||
    contractAmount > 10000000
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter the agreed contract amount as a whole-rupee value of at least ₹334."
    });
  }
  const totalPaise = contractAmount * 100;
  const firstPaise = Math.round(totalPaise * 0.3);
  const secondPaise = Math.round(totalPaise * 0.4);
  const milestoneAmounts = [firstPaise, secondPaise, totalPaise - firstPaise - secondPaise];
  if (!milestoneAmounts.every((amount) => Number.isSafeInteger(amount) && amount >= 10000)) {
    return res.status(400).json({
      success: false,
      message: "The agreed amount must leave at least ₹100 for each of the three milestones."
    });
  }
  const milestones = [
    { title: "Initial Work", amountPaise: milestoneAmounts[0] },
    { title: "Development Progress", amountPaise: milestoneAmounts[1] },
    { title: "Final Delivery", amountPaise: milestoneAmounts[2] }
  ];

  try {
    const conversation = await Conversation.findOne({
      _id: conversationId,
      client: req.account.id,
      applicationStatus: { $ne: "rejected" }
    });
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation was not found."
      });
    }
    const project = await Project.findOne({
      _id: conversation.project,
      client: req.account.id
    }).select("budget freelancerCount status");
    if (!project || project.status !== "open") {
      return res.status(404).json({
        success: false,
        message: "An open project was not found."
      });
    }
    const eligibleFreelancer = await Freelancer.findOne({
      _id: conversation.freelancer,
      approvalStatus: "approved",
      isBlocked: { $ne: true }
    }).select("_id");
    if (!eligibleFreelancer) {
      return res.status(409).json({
        success: false,
        message: "This freelancer is no longer eligible to be hired."
      });
    }

    const lockId = crypto.randomBytes(16).toString("hex");
    const staleLockBefore = new Date(Date.now() - 2 * 60 * 1000);
    const lockedProject = await Project.findOneAndUpdate(
      {
        _id: project._id,
        client: req.account.id,
        $or: [
          { contractPlanLockAt: null },
          { contractPlanLockAt: { $lt: staleLockBefore } }
        ]
      },
      {
        $set: {
          contractPlanLockId: lockId,
          contractPlanLockAt: new Date()
        }
      },
      { returnDocument: "after" }
    ).select("budget freelancerCount status");
    if (!lockedProject) {
      const projectStillExists = await Project.exists({
        _id: project._id,
        client: req.account.id
      });
      if (!projectStillExists) {
        return res.status(404).json({
          success: false,
          message: "Project was not found."
        });
      }
      return res.status(409).json({
        success: false,
        message: "Another milestone plan is being created for this project. Try again shortly."
      });
    }

    try {
      const existing = await Contract.findOne({ conversation: conversation._id });
      if (existing) {
        return res.status(409).json({
          success: false,
          message: "A milestone plan already exists for this freelancer."
        });
      }

      const projectContracts = await Contract.find({ project: conversation.project })
        .select("milestones")
        .lean();
      const allocatedPaise = projectContracts.reduce(
        (total, contract) =>
          total + contract.milestones.reduce(
            (milestoneTotal, milestone) => milestoneTotal + milestone.amountPaise,
            0
          ),
        0
      );
      if (lockedProject.status !== "open") {
        return res.status(409).json({
          success: false,
          message: "This project is no longer open for hiring."
        });
      }
      if (projectContracts.length >= (lockedProject.freelancerCount || 1)) {
        return res.status(409).json({
          success: false,
          message: "This project has reached its requested number of freelancers."
        });
      }
      if (allocatedPaise + totalPaise > lockedProject.budget * 100) {
        return res.status(400).json({
          success: false,
          message: "Milestone total plus existing plans must not exceed the project budget."
        });
      }

      const contract = await Contract.create({
        conversation: conversation._id,
        project: conversation.project,
        client: conversation.client,
        freelancer: conversation.freelancer,
        totalAmountPaise: totalPaise,
        milestones: milestones.map((milestone, index) => ({
          ...milestone,
          status: index === 0 ? "in_progress" : "locked",
          paymentStatus: index === 0 ? "ready_to_pay" : "locked"
        }))
      });
      try {
        await Conversation.updateOne(
          { _id: conversation._id, client: req.account.id },
          { $set: { applicationStatus: "accepted" } }
        );
      } catch (error) {
        console.error("Application acceptance state could not be updated:", error.message || error);
      }
      await createUserNotification(req.app, "freelancer", conversation.freelancer, {
        title: "Milestone plan received",
        detail: "The client sent a milestone plan for your application.",
        type: "contract_plan",
        href: `/freelancer/tasks`,
        metadata: { contractId: String(contract._id), conversationId: String(conversation._id) }
      });
      return res.status(201).json({
        success: true,
        contract: serializeContract(contract),
        message: "Milestone plan sent to the freelancer for approval."
      });
    } finally {
      await Project.updateOne(
        { _id: project._id, contractPlanLockId: lockId },
        { $set: { contractPlanLockId: "", contractPlanLockAt: null } }
      );
    }
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A milestone plan already exists for this freelancer."
      });
    }
    return next(error);
  }
}

async function acceptContract(req, res, next) {
  if (!objectIdIsValid(req.params.contractId)) {
    return res.status(400).json({ success: false, message: "Contract was not found." });
  }
  try {
    const contract = await Contract.findOneAndUpdate(
      {
        _id: req.params.contractId,
        freelancer: req.account.id,
        status: "awaiting_freelancer"
      },
      {
        $set: {
          status: "active",
          "milestones.0.status": "in_progress"
        }
      },
      { returnDocument: "after", runValidators: true }
    ).populate("project", "title budget");

    if (!contract) {
      return res.status(404).json({
        success: false,
        message: "Contract was not found or has already been decided."
      });
    }
    await createUserNotification(req.app, "client", contract.client, {
      title: "Milestone plan accepted",
      detail: "The freelancer accepted your milestone plan and can begin work.",
      type: "contract_accepted",
      href: "/client/tasks",
      metadata: { contractId: String(contract._id) }
    });
    return res.status(200).json({
      success: true,
      contract: serializeContract(contract),
      message: "Milestone plan accepted."
    });
  } catch (error) {
    return next(error);
  }
}

async function getContractPaymentQr(req, res, next) {
  const { contractId, milestoneId } = req.params;
  if (!objectIdIsValid(contractId) || (milestoneId && !objectIdIsValid(milestoneId))) {
    return res.status(400).json({ success: false, message: "Contract was not found." });
  }
  try {
    const contract = await Contract.findOne({
      _id: contractId,
      client: req.account.id,
      status: "active"
    });
    if (!contract) {
      return res.status(404).json({
        success: false,
        message: "Contract was not found."
      });
    }
    const milestone = milestoneId
      ? contract.milestones.id(milestoneId)
      : contract.milestones[contract.milestones.length - 1];
    const isEligible = milestoneId
      ? milestone?.paymentStatus === "ready_to_pay"
      : isFinalMilestoneSubmitted(contract);
    if (!isEligible) {
      return res.status(409).json({
        success: false,
        message: milestoneId
          ? "This milestone is not ready for payment."
          : "The payment QR is available after the final milestone is submitted."
      });
    }

    const freelancer = await Freelancer.findById(contract.freelancer)
      .select("+paymentQrImage +paymentQrContentType");
    if (!freelancer?.paymentQrImage || !freelancer.paymentQrContentType) {
      return res.status(409).json({
        success: false,
        message: "The freelancer has not uploaded a payment QR code yet."
      });
    }
    res.set("Content-Type", freelancer.paymentQrContentType);
    res.set("Cache-Control", "private, no-store");
    return res.status(200).send(Buffer.from(freelancer.paymentQrImage));
  } catch (error) {
    return next(error);
  }
}

async function submitMilestonePayment(req, res, next) {
      const { contractId, milestoneId } = req.params;
      const reference = typeof req.body?.reference === "string"
        ? req.body.reference.trim()
        : "";
      const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";
      const screenshotUrl = typeof req.body?.screenshotUrl === "string"
        ? req.body.screenshotUrl.trim()
        : "";
      if (
        !objectIdIsValid(contractId) ||
        !objectIdIsValid(milestoneId) ||
        !/^[A-Za-z0-9-]{6,80}$/.test(reference) ||
        note.length > 500 ||
        screenshotUrl.length > 2048
      ) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid transaction reference and optional note or secure screenshot link."
        });
      }
      if (screenshotUrl) {
        try {
          if (new URL(screenshotUrl).protocol !== "https:") throw new Error("Invalid URL");
        } catch {
          return res.status(400).json({
            success: false,
            message: "Payment screenshot links must use HTTPS."
          });
        }
      }

      let transaction;
      try {
        const contract = await Contract.findOne({
          _id: contractId,
          client: req.account.id,
          status: "active"
        });
        const milestone = contract?.milestones.id(milestoneId);
        if (!contract || !milestone) {
          return res.status(404).json({ success: false, message: "Milestone was not found." });
        }
        if (milestone.paymentStatus !== "ready_to_pay") {
          return res.status(409).json({
            success: false,
            message: milestone.paymentStatus === "disputed"
              ? "This payment is disputed and cannot be resubmitted."
              : "This milestone is not ready for payment."
          });
        }
        const freelancer = await Freelancer.findById(contract.freelancer).select("+paymentQrImage");
        if (!freelancer?.paymentQrImage) {
          return res.status(409).json({
            success: false,
            message: "The freelancer has not added payment details yet."
          });
        }

        transaction = await PaymentTransaction.create({
          contract: contract._id,
          milestoneId: milestone._id,
          project: contract.project,
          client: contract.client,
          freelancer: contract.freelancer,
          amountPaise: milestone.amountPaise,
          reference,
          screenshotUrl,
          note
        });
        milestone.paymentStatus = "pending_confirmation";
        milestone.paymentReference = reference;
        milestone.paymentNote = note;
        milestone.paymentScreenshotUrl = screenshotUrl;
        await contract.save();
        await createUserNotification(req.app, "freelancer", contract.freelancer, {
          title: "Payment awaiting confirmation",
          detail: `The client submitted payment details for ${milestone.title}. Confirm only after checking your account.`,
          type: "payment_submitted",
          href: "/freelancer/tasks",
          metadata: {
            contractId: String(contract._id),
            milestoneId: String(milestone._id),
            transactionId: String(transaction._id)
          }
        });
        return res.status(201).json({
          success: true,
          transaction: {
            _id: String(transaction._id),
            reference: transaction.reference,
            amountPaise: transaction.amountPaise,
            status: transaction.status,
            createdAt: transaction.createdAt
          },
          message: "Payment was submitted for freelancer confirmation. It has not been verified by FreelanceHub."
        });
      } catch (error) {
        if (transaction) {
          try {
            await PaymentTransaction.deleteOne({ _id: transaction._id });
          } catch (cleanupError) {
            console.error("Failed to remove payment record after payment submission failure:", cleanupError.message || cleanupError);
          }
        }
        if (error.code === 11000) {
          return res.status(409).json({
            success: false,
            message: "This transaction reference or milestone payment has already been submitted."
          });
        }
        return next(error);
      }
    }

async function confirmMilestonePayment(req, res, next) {
      const { contractId, milestoneId } = req.params;
      if (!objectIdIsValid(contractId) || !objectIdIsValid(milestoneId)) {
        return res.status(400).json({ success: false, message: "Milestone was not found." });
      }
      try {
        const contract = await Contract.findOne({
          _id: contractId,
          freelancer: req.account.id,
          status: "active"
        });
        const milestone = contract?.milestones.id(milestoneId);
        if (!contract || !milestone || milestone.paymentStatus !== "pending_confirmation") {
          return res.status(409).json({
            success: false,
            message: "There is no payment awaiting confirmation for this milestone."
          });
        }
        const transaction = await PaymentTransaction.findOne({
          contract: contract._id,
          milestoneId: milestone._id,
          freelancer: req.account.id,
          status: "pending_confirmation"
        });
        if (!transaction) {
          return res.status(409).json({
            success: false,
            message: "The payment record is no longer awaiting confirmation."
          });
        }
        transaction.status = "paid";
        transaction.confirmedAt = new Date();
        await transaction.save();

        milestone.paymentStatus = "paid";
        const milestoneIndex = contract.milestones.findIndex(
          (item) => String(item._id) === String(milestone._id)
        );
        if (
          milestone.status === "approved" &&
          milestoneIndex < contract.milestones.length - 1
        ) {
          contract.milestones[milestoneIndex + 1].status = "in_progress";
          contract.milestones[milestoneIndex + 1].paymentStatus = "ready_to_pay";
        }
        const complete = contract.milestones.every(
          (item) => item.status === "approved" && item.paymentStatus === "paid"
        );
        if (complete) contract.status = "completed";
        try {
          await contract.save();
        } catch (error) {
          try {
            await PaymentTransaction.updateOne(
              { _id: transaction._id, status: "paid" },
              { $set: { status: "pending_confirmation", confirmedAt: null } }
            );
          } catch (cleanupError) {
            console.error("Failed to restore payment confirmation state:", cleanupError.message || cleanupError);
          }
          throw error;
        }
        await createUserNotification(req.app, "client", contract.client, {
          title: "Freelancer confirmed payment",
          detail: `Receipt of the ${milestone.title} payment was confirmed.`,
          type: "payment_received",
          href: "/client/payments?tab=history",
          metadata: {
            contractId: String(contract._id),
            milestoneId: String(milestone._id),
            transactionId: String(transaction._id)
          }
        });
        return res.status(200).json({
          success: true,
          contract: serializeContract(contract),
          message: "Payment receipt confirmed."
        });
      } catch (error) {
        return next(error);
      }
    }

async function disputeMilestonePayment(req, res, next) {
      const { contractId, milestoneId } = req.params;
      const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
      if (
        !objectIdIsValid(contractId) ||
        !objectIdIsValid(milestoneId) ||
        reason.length < 10 ||
        reason.length > 1000
      ) {
        return res.status(400).json({
          success: false,
          message: "Provide a dispute explanation between 10 and 1,000 characters."
        });
      }
      try {
        const accountField = req.account.role;
        const contract = await Contract.findOne({
          _id: contractId,
          [accountField]: req.account.id
        });
        const milestone = contract?.milestones.id(milestoneId);
        if (!contract || !milestone || milestone.paymentStatus !== "pending_confirmation") {
          return res.status(409).json({
            success: false,
            message: "Only a payment awaiting confirmation can be disputed."
          });
        }
        const transaction = await PaymentTransaction.findOneAndUpdate(
          {
            contract: contract._id,
            milestoneId: milestone._id,
            status: "pending_confirmation"
          },
          {
            $set: {
              status: "disputed",
              disputeReason: reason,
              disputedAt: new Date()
            }
          },
          { new: true }
        );
        if (!transaction) {
          return res.status(409).json({ success: false, message: "Payment is already resolved." });
        }
        milestone.paymentStatus = "disputed";
        try {
          await contract.save();
        } catch (error) {
          try {
            await PaymentTransaction.updateOne(
              { _id: transaction._id, status: "disputed" },
              { $set: { status: "pending_confirmation", disputeReason: "", disputedAt: null } }
            );
          } catch (cleanupError) {
            console.error("Failed to restore disputed payment state:", cleanupError.message || cleanupError);
          }
          throw error;
        }
        const otherRole = req.account.role === "client" ? "freelancer" : "client";
        const otherId = req.account.role === "client" ? contract.freelancer : contract.client;
        await createUserNotification(req.app, otherRole, otherId, {
          title: "Payment disputed",
          detail: `A payment dispute was raised for ${milestone.title}. Further payment is paused.`,
          type: "payment_disputed",
          href: req.account.role === "client" ? "/freelancer/tasks" : "/client/payments?tab=history",
          metadata: {
            contractId: String(contract._id),
            milestoneId: String(milestone._id),
            transactionId: String(transaction._id)
          }
        });
        return res.status(200).json({
          success: true,
          transaction,
          message: "Payment disputed. Do not send or confirm another payment while it is under review."
        });
      } catch (error) {
        return next(error);
      }
    }

async function listClientPayments(req, res, next) {
      try {
        const transactions = await PaymentTransaction.find({ client: req.account.id })
          .populate("project", "title")
          .populate("freelancer", "name")
          .sort({ createdAt: -1 })
          .limit(200)
          .lean();
        return res.status(200).json({ success: true, transactions });
      } catch (error) {
        return next(error);
      }
    }

async function listFreelancerPayments(req, res, next) {
      try {
        const transactions = await PaymentTransaction.find({ freelancer: req.account.id })
          .populate("project", "title")
          .populate("client", "name")
          .populate("contract", "milestones")
          .sort({ createdAt: -1 })
          .limit(200)
          .lean();
        const detailedTransactions = transactions.map((transaction) => {
          const milestone = transaction.contract?.milestones?.find(
            (item) => String(item._id) === String(transaction.milestoneId)
          );
          return {
            ...transaction,
            milestoneTitle: milestone?.title || "Milestone"
          };
        });
        return res.status(200).json({ success: true, transactions: detailedTransactions });
      } catch (error) {
        return next(error);
      }
    }

async function submitMilestone(req, res, next) {
  const { contractId, milestoneId } = req.params;
  const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";
  if (!objectIdIsValid(contractId) || !objectIdIsValid(milestoneId)) {
    return res.status(400).json({ success: false, message: "Milestone was not found." });
  }
  if (note.length > 2000) {
    return res.status(400).json({
      success: false,
      message: "Milestone update must be 2,000 characters or fewer."
    });
  }
  try {
    const contract = await Contract.findOne({
      _id: contractId,
      freelancer: req.account.id,
      status: "active"
    });
    const milestone = contract?.milestones.id(milestoneId);
    if (!milestone || milestone.status !== "in_progress") {
      return res.status(409).json({
        success: false,
        message: "Only an in-progress milestone can be submitted for review."
      });
    }
    milestone.status = "submitted";
    milestone.submissionNote = note;
    milestone.submittedAt = new Date();
    await contract.save();
    const isFinalMilestone = String(contract.milestones[contract.milestones.length - 1]._id) === String(milestoneId);
    await createUserNotification(req.app, "client", contract.client, {
      title: isFinalMilestone ? "Completed project submitted for review" : "Milestone submitted for review",
      detail: isFinalMilestone
        ? "The freelancer submitted the completed project for your review."
        : "The freelancer submitted milestone work for your review.",
      type: "milestone_submitted",
      href: isFinalMilestone ? "/client/reviews-complaints?tab=reviews" : "/client/tasks",
      metadata: { contractId: String(contract._id), milestoneId: String(milestone._id) }
    });
    return res.status(200).json({
      success: true,
      contract: serializeContract(contract)
    });
  } catch (error) {
    return next(error);
  }
}

async function approveMilestone(req, res, next) {
  const { contractId, milestoneId } = req.params;
  if (!objectIdIsValid(contractId) || !objectIdIsValid(milestoneId)) {
    return res.status(400).json({ success: false, message: "Milestone was not found." });
  }
  try {
    const contract = await Contract.findOne({
      _id: contractId,
      client: req.account.id,
      status: "active"
    });
    const index = contract?.milestones.findIndex(
      (milestone) => String(milestone._id) === milestoneId
    );
    if (!contract || index < 0 || contract.milestones[index].status !== "submitted") {
      return res.status(409).json({
        success: false,
        message: "Only a submitted milestone can be approved."
      });
    }

    const now = new Date();
    const milestone = contract.milestones[index];
    const nextMilestone = contract.milestones[index + 1];
    const mayUnlockNext =
      Boolean(nextMilestone) &&
      nextMilestone.status === "locked" &&
      (milestone.paymentStatus === "paid" || milestone.paymentStatus == null);
    const allPreviousPaid = contract.milestones
      .slice(0, index)
      .every((item) => item.status === "approved" && (item.paymentStatus === "paid" || item.paymentStatus == null));
    const completeAfterApproval =
      !nextMilestone &&
      milestone.paymentStatus === "paid" &&
      allPreviousPaid;
    const set = {
      "milestones.$.status": "approved",
      "milestones.$.approvedAt": now
    };
    if (mayUnlockNext) {
      set[`milestones.${index + 1}.status`] = "in_progress";
      if (nextMilestone.paymentStatus !== undefined) {
        set[`milestones.${index + 1}.paymentStatus`] = "ready_to_pay";
      }
    }
    if (completeAfterApproval) set.status = "completed";
    const filter = {
      _id: contract._id,
      client: req.account.id,
      status: "active",
      milestones: {
        $elemMatch: { _id: milestone._id, status: "submitted" }
      }
    };
    if (mayUnlockNext) filter[`milestones.${index + 1}.status`] = "locked";
    const updatedContract = await Contract.findOneAndUpdate(
      filter,
      { $set: set },
      { returnDocument: "after", runValidators: true }
    );
    if (!updatedContract) {
      return res.status(409).json({
        success: false,
        message: "This milestone has already been reviewed."
      });
    }
    await createUserNotification(req.app, "freelancer", updatedContract.freelancer, {
      title: "Milestone approved",
      detail: "The client approved a milestone. The next one is ready.",
      type: "milestone_approved",
      href: "/freelancer/tasks",
      metadata: { contractId: String(updatedContract._id), milestoneId }
    });
    return res.status(200).json({
      success: true,
      contract: serializeContract(updatedContract),
      message: mayUnlockNext
        ? "Milestone approved. The next milestone is ready."
        : "Milestone work approved."
    });
  } catch (error) {
    return next(error);
  }
}

async function markContractPaymentSent(req, res, next) {
  const { contractId } = req.params;
  if (!objectIdIsValid(contractId)) {
    return res.status(400).json({ success: false, message: "Contract was not found." });
  }
  try {
    const contract = await Contract.findOne({
      _id: contractId,
      client: req.account.id,
      status: "active"
    });
    if (!contract) {
      return res.status(404).json({
        success: false,
        message: "Contract was not found."
      });
    }
    if (!isFinalMilestoneSubmitted(contract)) {
      return res.status(409).json({
        success: false,
        message: "Payment can be marked sent after the final milestone is submitted."
      });
    }
    const freelancer = await Freelancer.findById(contract.freelancer)
      .select("+paymentQrImage");
    if (!freelancer?.paymentQrImage) {
      return res.status(409).json({
        success: false,
        message: "The freelancer has not uploaded a payment QR code yet."
      });
    }

    const finalMilestone = contract.milestones[contract.milestones.length - 1];
    const updatedContract = await Contract.findOneAndUpdate(
      {
        _id: contract._id,
        client: req.account.id,
        status: "active",
        milestones: {
          $elemMatch: { _id: finalMilestone._id, status: "submitted" }
        }
      },
      {
        $set: {
          status: "payment_sent",
          paymentSentAt: new Date(),
          "milestones.$.status": "payment_sent"
        }
      },
      { returnDocument: "after", runValidators: true }
    );
    if (!updatedContract) {
      return res.status(409).json({
        success: false,
        message: "Payment was already marked as sent."
      });
    }
    await createUserNotification(req.app, "freelancer", updatedContract.freelancer, {
      title: "Client marked payment as sent",
      detail: "Check your account and confirm receipt only after the funds arrive.",
      type: "payment_sent",
      href: "/freelancer/tasks",
      metadata: { contractId: String(updatedContract._id) }
    });
    return res.status(200).json({
      success: true,
      contract: serializeContract(updatedContract),
      message: "Payment marked as sent. The freelancer must confirm receipt."
    });
  } catch (error) {
    return next(error);
  }
}

async function confirmPaymentReceived(req, res, next) {
  const { contractId } = req.params;
  if (!objectIdIsValid(contractId)) {
    return res.status(400).json({ success: false, message: "Contract was not found." });
  }
  try {
    const contract = await Contract.findOneAndUpdate(
      {
        _id: contractId,
        freelancer: req.account.id,
        status: "payment_sent",
        milestones: {
          $elemMatch: { status: "payment_sent" }
        }
      },
      {
        $set: {
          status: "completed",
          paymentReceivedAt: new Date(),
          "milestones.$[].status": "paid"
        }
      },
      { returnDocument: "after", runValidators: true }
    );
    if (!contract) {
      return res.status(409).json({
        success: false,
        message: "There is no client-reported payment awaiting confirmation."
      });
    }
    await createUserNotification(req.app, "client", contract.client, {
      title: "Payment receipt confirmed",
      detail: "The freelancer confirmed receipt. The project is complete.",
      type: "payment_received",
      href: "/client/tasks",
      metadata: { contractId: String(contract._id) }
    });
    return res.status(200).json({
      success: true,
      contract: serializeContract(contract),
      message: "Payment receipt confirmed and project completed."
    });
  } catch (error) {
    return next(error);
  }
}

async function createReview(req, res, next) {
  const { contractId } = req.params;
  const rating = Number(req.body?.rating);
  const comment =
    typeof req.body?.comment === "string" ? req.body.comment.trim() : "";
  if (
    !objectIdIsValid(contractId) ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    comment.length < 5 ||
    comment.length > 2000
  ) {
    return res.status(400).json({
      success: false,
      message: "Choose a 1–5 star rating and enter a review of 5–2,000 characters."
    });
  }
  try {
    const contract = await Contract.findOne({
      _id: contractId,
      client: req.account.id,
      status: { $in: ["active", "payment_sent", "completed"] }
    });
    const finalMilestone = contract?.milestones?.[contract.milestones.length - 1];
    const finalProjectSubmitted = finalMilestone &&
      ["submitted", "approved", "payment_sent", "paid"].includes(finalMilestone.status);
    if (!contract || (!finalProjectSubmitted && contract.status !== "completed")) {
      return res.status(409).json({
        success: false,
        message: "Reviews are available after the freelancer submits the completed project."
      });
    }
    const review = await Review.create({
      contract: contract._id,
      project: contract.project,
      client: contract.client,
      freelancer: contract.freelancer,
      rating,
      comment
    });
    await createUserNotification(req.app, "freelancer", contract.freelancer, {
      title: "You received client feedback",
      detail: `You received a ${rating}/5 review for a completed project.`,
      type: "review_received",
      href: "/freelancer/tasks",
      metadata: { contractId: String(contract._id), rating }
    });
    return res.status(201).json({
      success: true,
      review: {
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt
      }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A review has already been submitted for this contract."
      });
    }
    return next(error);
  }
}

async function listFreelancerReviews(req, res, next) {
  try {
    const reviews = await Review.find({ freelancer: req.account.id })
      .populate("client", "name")
      .populate("project", "title")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return res.status(200).json({
      success: true,
      reviews: reviews.map((review) => ({
        rating: review.rating,
        comment: review.comment,
        clientName: review.client?.name || "Client",
        projectTitle: review.project?.title || "Project",
        createdAt: review.createdAt
      }))
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getConversationContract,
  createContract,
  acceptContract,
  getContractPaymentQr,
  submitMilestonePayment,
  confirmMilestonePayment,
  disputeMilestonePayment,
  listClientPayments,
  listFreelancerPayments,
  submitMilestone,
  approveMilestone,
  markContractPaymentSent,
  confirmPaymentReceived,
  createReview,
  listFreelancerReviews,
  serializeContract
};
