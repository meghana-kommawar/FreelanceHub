const express = require("express");
const {
  listConversations,
  listMessages,
  sendMessage,
  deleteMessage
} = require("../controllers/conversationController");
const { requireChatUser } = require("../middleware/requireChatUser");

function createChatRouter(role) {
  const router = express.Router();

  router.use((req, res, next) => requireChatUser(req, res, next, role));
  router.get("/conversations", listConversations);
  router.get("/conversations/:conversationId/messages", listMessages);
  router.post("/conversations/:conversationId/messages", sendMessage);
  router.delete("/conversations/:conversationId/messages/:messageId", deleteMessage);

  return router;
}

module.exports = createChatRouter;
