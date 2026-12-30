const test = require("node:test");
const assert = require("node:assert/strict");
const Project = require("../models/Project");
const Conversation = require("../models/Conversation");
const Contract = require("../models/Contract");
const Client = require("../models/Client");
const { applyToProject } = require("../controllers/freelancerProjectController");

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

test("freelancer proposal creates a pending application with verified project details", async () => {
  const originalProjectFindOne = Project.findOne;
  const originalConversationFindOne = Conversation.findOne;
  const originalConversationCreate = Conversation.create;
  const originalContractCountDocuments = Contract.countDocuments;
  const originalClientFindOne = Client.findOne;
  const projectId = "0123456789abcdef01234567";
  const freelancerId = "1123456789abcdef01234567";
  const conversation = {
    _id: "2123456789abcdef01234567",
    project: projectId,
    freelancer: freelancerId,
    initiatedBy: "freelancer",
    applicationStatus: "pending",
    proposalAmount: 1200,
    proposalTimeline: "Two weeks",
    coverLetter: "I can deliver the requested work.",
    save: async function save() { return this; }
  };
  Project.findOne = () => ({
    select: async () => ({ _id: projectId, client: "3123456789abcdef01234567" })
  });
  Conversation.findOne = async () => null;
  Contract.countDocuments = async () => 0;
  Client.findOne = () => ({ select: async () => ({ _id: "3123456789abcdef01234567" }) });
  Conversation.create = async (value) => Object.assign(conversation, value);

  const response = createResponse();
  try {
    await applyToProject({
      params: { projectId },
      body: {
        proposalAmount: 1200,
        proposalTimeline: "Two weeks",
        coverLetter: "I can deliver the requested work."
      },
      freelancer: { id: freelancerId, name: "Freelancer" },
      app: { get: () => null }
    }, response);
  } finally {
    Project.findOne = originalProjectFindOne;
    Conversation.findOne = originalConversationFindOne;
    Conversation.create = originalConversationCreate;
    Contract.countDocuments = originalContractCountDocuments;
    Client.findOne = originalClientFindOne;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.conversationId, conversation._id);
  assert.equal(conversation.applicationStatus, "pending");
  assert.equal(conversation.proposalAmount, 1200);
});

test("freelancer cannot submit a duplicate project application", async () => {
  const originalProjectFindOne = Project.findOne;
  const originalConversationFindOne = Conversation.findOne;
  const originalClientFindOne = Client.findOne;
  const projectId = "0123456789abcdef01234567";
  const existing = { _id: "2123456789abcdef01234567", applicationStatus: "pending" };
  Project.findOne = () => ({ select: async () => ({ _id: projectId, client: "3123456789abcdef01234567", freelancerCount: 1 }) });
  Client.findOne = () => ({ select: async () => ({ _id: "3123456789abcdef01234567" }) });
  Conversation.findOne = async () => existing;
  const response = createResponse();
  try {
    await applyToProject({
      params: { projectId },
      body: { proposalAmount: 1200, proposalTimeline: "Two weeks", coverLetter: "I can deliver the requested work." },
      freelancer: { id: "1123456789abcdef01234567", name: "Freelancer" }
    }, response);
  } finally {
    Project.findOne = originalProjectFindOne;
    Conversation.findOne = originalConversationFindOne;
    Client.findOne = originalClientFindOne;
  }
  assert.equal(response.statusCode, 409);
  assert.match(response.body.message, /already have an application or invitation/);
});

test("freelancer proposal rejects invalid quote and missing proposal detail", async () => {
  const response = createResponse();
  await applyToProject({
    params: { projectId: "0123456789abcdef01234567" },
    body: { proposalAmount: 99, proposalTimeline: "", coverLetter: "" },
    freelancer: { id: "1123456789abcdef01234567", name: "Freelancer" }
  }, response);
  assert.equal(response.statusCode, 400);
});
