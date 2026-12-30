const mongoose = require("mongoose");

const adminNotificationSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    detail: { type: String, required: true, trim: true, maxlength: 500 },
    type: {
      type: String,
      required: true,
      enum: ["client_registration", "freelancer_registration", "approval", "complaint", "feedback", "contact", "project", "application", "message", "payment", "other"]
    },
    href: { type: String, default: "/admin/dashboard", maxlength: 300 },
    readAt: { type: Date, default: null },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} }
  },
  { timestamps: true }
);

adminNotificationSchema.index({ readAt: 1, createdAt: -1 });

module.exports =
  mongoose.models.AdminNotification ||
  mongoose.model("AdminNotification", adminNotificationSchema);
