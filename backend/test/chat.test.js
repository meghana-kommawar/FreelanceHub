const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const { sendMessage, listMessages, deleteMessage } = require("../controllers/conversationController");
const { acceptProject } = require("../controllers/freelancerProjectController");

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

test("conversations are unique per freelancer and project", () => {
  const projectFreelancerIndex = Conversation.schema.indexes().find(
    ([fields]) => fields.project === 1 && fields.freelancer === 1
  );
  assert.ok(projectFreelancerIndex);
  assert.equal(projectFreelancerIndex[1].unique, true);
});

test("messages require a participant, conversation, role, and nonempty text", async () => {
  const message = new Message({
    conversation: new mongoose.Types.ObjectId(),
    sender: new mongoose.Types.ObjectId(),
    senderRole: "client",
    text: "  Project details are ready.  "
  });
  await message.validate();
  assert.equal(message.text, "Project details are ready.");

  const invalidMessage = new Message({ senderRole: "admin", text: " " });
  const validation = await invalidMessage.validate().then(
    () => null,
    (error) => error
  );
  assert.ok(validation);
  assert.ok(validation.errors.conversation);
  assert.ok(validation.errors.sender);
  assert.ok(validation.errors.senderRole);
  assert.ok(validation.errors.text);
});

test("chat endpoints reject invalid IDs and empty or oversized messages", async () => {
  const invalidIdResponse = createResponse();
  await listMessages(
    { params: { conversationId: "invalid" }, chatUser: { id: "client", role: "client" } },
    invalidIdResponse
  );
  assert.equal(invalidIdResponse.statusCode, 400);

  for (const text of ["   ", "x".repeat(2001)]) {
    const response = createResponse();
    await sendMessage(
      {
        params: { conversationId: new mongoose.Types.ObjectId().toString() },
        body: { text },
        chatUser: { id: "client", role: "client" }
      },
      response
    );
    assert.equal(response.statusCode, 400);
  }
});

test("chat delete is restricted to the sender within a conversation", async () => {
  const conversationId = new mongoose.Types.ObjectId().toString();
  const messageId = new mongoose.Types.ObjectId().toString();
  const originalFindOne = Conversation.findOne;
  const originalMessageFindOne = Message.findOne;
  const originalUpdateOne = Conversation.updateOne;

  Conversation.findOne = () => ({ select: async () => ({ _id: conversationId }) });
  const message = {
    _id: messageId,
    conversation: conversationId,
    sender: "client-id",
    senderRole: "client",
    text: "Private project details",
    deletedAt: null,
    createdAt: new Date(),
    save: async function save() { return this; }
  };
  Message.findOne = async () => message;
  Conversation.updateOne = async () => ({ acknowledged: true });

  const ownResponse = createResponse();
  try {
    await deleteMessage({
      params: { conversationId, messageId },
      chatUser: { id: "client-id", role: "client" },
      app: { get: () => null }
    }, ownResponse, (error) => { throw error; });
  } finally {
    Conversation.findOne = originalFindOne;
    Message.findOne = originalMessageFindOne;
    Conversation.updateOne = originalUpdateOne;
  }

  assert.equal(ownResponse.statusCode, 200);
  assert.equal(ownResponse.body.message.text, "This message was deleted");
  assert.ok(message.deletedAt);

  Conversation.findOne = () => ({ select: async () => ({ _id: conversationId }) });
  Message.findOne = async () => null;
  const otherResponse = createResponse();
  try {
    await deleteMessage({
      params: { conversationId, messageId },
      chatUser: { id: "freelancer-id", role: "freelancer" },
      app: { get: () => null }
    }, otherResponse, (error) => { throw error; });
  } finally {
    Conversation.findOne = originalFindOne;
    Message.findOne = originalMessageFindOne;
  }

  assert.equal(otherResponse.statusCode, 403);
  assert.equal(otherResponse.body.message, "Only the sender can delete this message.");
});

test("freelancer acceptance rejects malformed project IDs", async () => {
  const response = createResponse();
  await acceptProject(
    { params: { projectId: "invalid" }, freelancer: { id: "freelancer-id" } },
    response
  );
  assert.equal(response.statusCode, 400);
  assert.equal(response.body.message, "Project was not found.");
});
