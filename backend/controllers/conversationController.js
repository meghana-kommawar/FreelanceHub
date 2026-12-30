const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const { createUserNotification } = require("../services/notificationService");

function getMemberFilter(conversationId, user) {
  return {
    _id: conversationId,
    [user.role]: user.id
  };
}

function validateConversationId(conversationId) {
  return mongoose.isValidObjectId(conversationId);
}

function serializeMessage(message) {
  return {
    _id: String(message._id),
    conversation: String(message.conversation),
    sender: String(message.sender),
    senderRole: message.senderRole,
    text: message.deletedAt ? "This message was deleted" : message.text,
    deletedAt: message.deletedAt || null,
    readByClientAt: message.readByClientAt || null,
    readByFreelancerAt: message.readByFreelancerAt || null,
    createdAt: message.createdAt
  };
}

async function listConversations(req, res, next) {
  try {
    const conversations = await Conversation.find({
      [req.chatUser.role]: req.chatUser.id
    })
      .populate("project", "title status")
      .populate("client", "name")
      .populate("freelancer", "name")
      .sort({ updatedAt: -1 })
      .limit(50)
      .lean();

    const conversationIds = conversations.map(({ _id }) => _id);
    const messages = await Message.aggregate([
      { $match: { conversation: { $in: conversationIds } } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$conversation",
          message: { $first: "$$ROOT" }
        }
      }
    ]);
    const latestByConversation = new Map();
    for (const message of messages) {
      latestByConversation.set(String(message._id), serializeMessage(message.message));
    }
    const unreadByConversation = new Map();
    await Promise.all(conversations.map(async (conversation) => {
      const unreadCount = await Message.countDocuments({
        conversation: conversation._id,
        senderRole: req.chatUser.role === "client" ? "freelancer" : "client",
        [req.chatUser.role === "client" ? "readByClientAt" : "readByFreelancerAt"]: null
      });
      unreadByConversation.set(String(conversation._id), unreadCount);
    }));

    return res.status(200).json({
      success: true,
      conversations: conversations.map((conversation) => ({
        _id: String(conversation._id),
        project: conversation.project,
        participant:
          req.chatUser.role === "client"
            ? conversation.freelancer
            : conversation.client,
        updatedAt: conversation.updatedAt,
        unreadCount: unreadByConversation.get(String(conversation._id)) || 0,
        latestMessage: latestByConversation.get(String(conversation._id)) || null
      }))
    });
  } catch (error) {
    return next(error);
  }
}

async function listMessages(req, res, next) {
  if (!validateConversationId(req.params.conversationId)) {
    return res.status(400).json({
      success: false,
      message: "Conversation was not found."
    });
  }

  try {
    const conversation = await Conversation.findOne(
      getMemberFilter(req.params.conversationId, req.chatUser)
    ).select("_id");
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation was not found."
      });
    }

    const messages = await Message.find({ conversation: conversation._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    const readField = req.chatUser.role === "client" ? "readByClientAt" : "readByFreelancerAt";
    await Message.updateMany(
      {
        conversation: conversation._id,
        senderRole: req.chatUser.role === "client" ? "freelancer" : "client",
        [readField]: null
      },
      { $set: { [readField]: new Date() } }
    );
    return res.status(200).json({
      success: true,
      messages: messages.reverse().map(serializeMessage)
    });
  } catch (error) {
    return next(error);
  }
}

async function sendMessage(req, res, next) {
  if (!validateConversationId(req.params.conversationId)) {
    return res.status(400).json({
      success: false,
      message: "Conversation was not found."
    });
  }

  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  if (!text || text.length > 2000) {
    return res.status(400).json({
      success: false,
      message: "Messages must contain between 1 and 2,000 characters."
    });
  }

  try {
    const conversation = await Conversation.findOne(
      getMemberFilter(req.params.conversationId, req.chatUser)
    ).select("_id client freelancer project");
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation was not found."
      });
    }

    const message = await Message.create({
      conversation: conversation._id,
      sender: req.chatUser.id,
      senderRole: req.chatUser.role,
      text
    });
    await Conversation.updateOne(
      { _id: conversation._id },
      { $set: { updatedAt: message.createdAt } }
    );

    const serialized = serializeMessage(message);
    const io = req.app.get("io");
    if (io) io.to(String(conversation._id)).emit("message:new", serialized);
    const recipientRole = req.chatUser.role === "client" ? "freelancer" : "client";
    const recipient = recipientRole === "client" ? conversation.client : conversation.freelancer;
    await createUserNotification(req.app, recipientRole, recipient, {
      title: "New message",
      detail: text.slice(0, 240),
      type: "new_message",
      href: `/${recipientRole}/messages?conversation=${conversation._id}`,
      metadata: { conversationId: String(conversation._id) }
    });
    return res.status(201).json({ success: true, message: serialized });
  } catch (error) {
    return next(error);
  }
}

async function deleteMessage(req, res, next) {
  const { conversationId, messageId } = req.params;
  if (!validateConversationId(conversationId) || !mongoose.isValidObjectId(messageId)) {
    return res.status(400).json({
      success: false,
      message: "Message was not found."
    });
  }

  try {
    const conversation = await Conversation.findOne(
      getMemberFilter(conversationId, req.chatUser)
    ).select("_id");
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation was not found."
      });
    }

    const message = await Message.findOne({
      _id: messageId,
      conversation: conversation._id,
      sender: req.chatUser.id,
      senderRole: req.chatUser.role,
      deletedAt: null
    });
    if (!message) {
      return res.status(403).json({
        success: false,
        message: "Only the sender can delete this message."
      });
    }

    message.text = "";
    message.deletedAt = new Date();
    message.deletedBy = req.chatUser.id;
    await message.save();

    await Conversation.updateOne(
      { _id: conversation._id },
      { $set: { updatedAt: message.deletedAt } }
    );

    const serialized = serializeMessage(message);
    const io = req.app.get("io");
    if (io) io.to(String(conversation._id)).emit("message:deleted", serialized);
    return res.status(200).json({ success: true, message: serialized });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listConversations, listMessages, sendMessage, deleteMessage };
