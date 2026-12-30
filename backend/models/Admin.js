
const mongoose = require("mongoose");

const adminSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true
    },

    role: {
      type: String,
      default: "admin"
    },

    isActive: {
      type: Boolean,
      default: true
    },
    notificationPreferences: {
      clientRegistration: { type: Boolean, default: true },
      freelancerRegistration: { type: Boolean, default: true },
      complaints: { type: Boolean, default: true },
      feedback: { type: Boolean, default: true },
      emailNotifications: { type: Boolean, default: true },
      messages: { type: Boolean, default: true },
      projectUpdates: { type: Boolean, default: true },
      paymentConfirmations: { type: Boolean, default: true }
    },

    authVersion: {
      type: Number,
      default: 0
    },

    passwordResetOtpHash: {
      type: String,
      default: null
    },

    passwordResetOtpExpiresAt: {
      type: Date,
      default: null
    },

    passwordResetOtpAttempts: {
      type: Number,
      default: 0
    },

    passwordResetOtpSentAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

const Admin = mongoose.model("Admin", adminSchema);

module.exports = Admin;
