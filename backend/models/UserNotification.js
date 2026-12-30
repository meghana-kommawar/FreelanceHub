const mongoose = require("mongoose");

const userNotificationSchema = new mongoose.Schema(
  {
    recipientRole: {
      type: String,
      required: true,
      enum: ["client", "freelancer"]
    },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    detail: { type: String, required: true, trim: true, maxlength: 500 },
    type: { type: String, required: true, trim: true, maxlength: 50 },
    href: { type: String, default: "/", maxlength: 300 },
    readAt: { type: Date, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
  },
  { timestamps: true }
);

userNotificationSchema.index({ recipientRole: 1, recipient: 1, readAt: 1, createdAt: -1 });

module.exports =
  mongoose.models.UserNotification ||
  mongoose.model("UserNotification", userNotificationSchema);
