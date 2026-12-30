const mongoose = require("mongoose");
const UserNotification = require("../models/UserNotification");

function getUser(req) {
  if (req.client) return { role: "client", id: req.client.id };
  return { role: "freelancer", id: req.freelancer.id };
}

async function listUserNotifications(req, res, next) {
  const user = getUser(req);
  try {
    const notifications = await UserNotification.find({
      recipientRole: user.role,
      recipient: user.id
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return res.status(200).json({ success: true, notifications });
  } catch (error) {
    return next(error);
  }
}

async function markUserNotificationRead(req, res, next) {
  const user = getUser(req);
  const isAll = req.params.notificationId === "all";
  if (!isAll && !mongoose.isValidObjectId(req.params.notificationId)) {
    return res.status(400).json({ success: false, message: "Choose a valid notification." });
  }
  try {
    if (isAll) {
      await UserNotification.updateMany(
        { recipientRole: user.role, recipient: user.id, readAt: null },
        { $set: { readAt: new Date() } }
      );
      return res.status(200).json({ success: true });
    }
    const notification = await UserNotification.findOneAndUpdate(
      { _id: req.params.notificationId, recipientRole: user.role, recipient: user.id },
      { $set: { readAt: new Date() } },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification was not found." });
    }
    return res.status(200).json({ success: true, notification });
  } catch (error) {
    return next(error);
  }
}

module.exports = { listUserNotifications, markUserNotificationRead };
