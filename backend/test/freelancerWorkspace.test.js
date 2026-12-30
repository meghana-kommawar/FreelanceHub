const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Contract = require("../models/Contract");
const Conversation = require("../models/Conversation");
const FreelancerComplaint = require("../models/FreelancerComplaint");
const UserNotification = require("../models/UserNotification");
const Review = require("../models/Review");
const {
  createComplaint,
  getWorkspaceSummary
} = require("../controllers/freelancerWorkspaceController");

function createResponse() {
  return {
    statusCode: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    }
  };
}

test("freelancer complaints validate private report status and content", async () => {
  const complaint = new FreelancerComplaint({
    freelancer: new mongoose.Types.ObjectId(),
    subject: "Milestone payment question",
    category: "payment",
    description: "Please review the payment status for my completed project."
  });
  await complaint.validate();
  assert.equal(complaint.status, "submitted");

  const response = createResponse();
  await createComplaint(
    {
      freelancer: { id: new mongoose.Types.ObjectId().toString() },
      body: { subject: "Too short", category: "other", description: "No" }
    },
    response,
    (error) => {
      throw error;
    }
  );
  assert.equal(response.statusCode, 400);
});

test("freelancer dashboard summary uses account-owned records and paid milestone amounts", async () => {
  const originalConversationCount = Conversation.countDocuments;
  const originalConversationAggregate = Conversation.aggregate;
  const originalContractFind = Contract.find;
  const originalContractAggregate = Contract.aggregate;
  const originalNotificationCount = UserNotification.countDocuments;
  const originalReviewAggregate = Review.aggregate;
  Conversation.countDocuments = async () => 4;
  Conversation.aggregate = async () => [];
  Contract.aggregate = async () => [];
  Review.aggregate = async () => [];
  Contract.find = () => ({
    select: () => ({
      lean: async () => [
        {
          status: "active",
          milestones: [
            { amountPaise: 30000, paymentStatus: "paid" },
            { amountPaise: 40000, paymentStatus: "pending_confirmation" }
          ]
        },
        { status: "payment_sent", milestones: [] },
        { status: "completed", milestones: [{ amountPaise: 60000, status: "paid" }] }
      ]
    })
  });
  UserNotification.countDocuments = async () => 2;
  const response = createResponse();
  try {
    await getWorkspaceSummary({
      freelancer: { id: "0123456789abcdef01234567" }
    }, response, (error) => { throw error; });
  } finally {
    Conversation.countDocuments = originalConversationCount;
    Conversation.aggregate = originalConversationAggregate;
    Contract.find = originalContractFind;
    Contract.aggregate = originalContractAggregate;
    UserNotification.countDocuments = originalNotificationCount;
    Review.aggregate = originalReviewAggregate;
  }
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.summary, {
    applications: 4,
    contracts: 3,
    activeProjects: 2,
    completedProjects: 1,
    earningsPaise: 90000,
    unreadNotifications: 2,
    analytics: {
      applicationMonthly: [],
      earningsMonthly: [],
      applicationOutcome: [],
      workProgress: [],
      ratingStats: { averageRating: 0, totalReviews: 0 }
    }
  });
});
