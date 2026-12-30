const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");
const Conversation = require("../models/Conversation");
const { authenticateChatUser } = require("../middleware/requireChatUser");
const { getJwtSecret } = require("../utils/clientAuthUtils");

function configureChatSocket(io) {
  io.use(async (socket, next) => {
    try {
      const adminToken = socket.handshake.auth?.adminToken;
      if (adminToken) {
        const payload = jwt.verify(adminToken, getJwtSecret(), {
          issuer: "freelancehub",
          algorithms: ["HS256"]
        });
        const admin = payload.role === "admin" && payload.sub
          ? await Admin.findById(payload.sub).select("_id role isActive authVersion")
          : null;
        if (
          !admin ||
          !admin.isActive ||
          Number(payload.authVersion || 0) !== admin.authVersion
        ) {
          return next(new Error("Administrator session is invalid."));
        }
        socket.data.adminUser = { id: String(admin._id), role: "admin" };
        return next();
      }
      const user = await authenticateChatUser({
        headers: { cookie: socket.request.headers.cookie || "" }
      }, socket.handshake.auth?.role);
      if (!user) {
        return next(new Error("Please sign in with an approved account."));
      }
      socket.data.chatUser = user;
      return next();
    } catch (error) {
      console.error("Chat socket authentication failed:", error.message || error);
      return next(new Error("Chat authentication failed."));
    }
  });

  io.on("connection", (socket) => {
    if (socket.data.adminUser) {
      socket.join("admins");
      return;
    }
    socket.join(`${socket.data.chatUser.role}:${socket.data.chatUser.id}`);

    socket.on("conversation:join", async (conversationId, acknowledge = () => {}) => {
      if (typeof acknowledge !== "function") {
        return;
      }
      if (!mongoose.isValidObjectId(conversationId)) {
        return acknowledge({ success: false });
      }

      try {
        const membership = await Conversation.exists({
          _id: conversationId,
          [socket.data.chatUser.role]: socket.data.chatUser.id
        });
        if (!membership) {
          return acknowledge({ success: false });
        }
        await socket.join(String(conversationId));
        return acknowledge({ success: true });
      } catch (error) {
        console.error("Chat conversation could not be joined:", error.message || error);
        return acknowledge({
          success: false,
          message: "Conversation could not be joined."
        });
      }
    });
  });
}

module.exports = configureChatSocket;
