const mongoose = require("mongoose");

const clientSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    githubUrl: {
      type: String,
      trim: true,
      default: ""
    },
    linkedinUrl: {
      type: String,
      trim: true,
      default: ""
    },
    location: {
      type: String,
      trim: true,
      default: "",
      maxlength: 120
    },
    companyName: {
      type: String,
      trim: true,
      default: "",
      maxlength: 120
    },
    companyDescription: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000
    },
    websiteUrl: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2048
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2048
    },
    avatarImage: {
      type: Buffer,
      default: null,
      select: false
    },
    avatarContentType: {
      type: String,
      enum: ["image/png", "image/jpeg", ""],
      default: "",
      select: false
    },
    avatarUpdatedAt: {
      type: Date,
      default: null
    },
    notificationPreferences: {
      email: { type: Boolean, default: true },
      projects: { type: Boolean, default: true },
      applications: { type: Boolean, default: true },
      messages: { type: Boolean, default: true },
      milestones: { type: Boolean, default: true },
      payments: { type: Boolean, default: true },
      complaints: { type: Boolean, default: true }
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    emailVerified: {
      type: Boolean,
      default: false
    },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "approved",
      index: true
    },
    isBlocked: {
      type: Boolean,
      default: false,
      index: true
    },
    blockedAt: {
      type: Date,
      default: null
    },
    blockReason: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500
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
    timestamps: true,
    toJSON: {
      transform(_document, value) {
        delete value.passwordHash;
        delete value.passwordResetOtpHash;
        delete value.passwordResetOtpExpiresAt;
        delete value.passwordResetOtpAttempts;
        delete value.passwordResetOtpSentAt;
        return value;
      }
    }
  }
);

module.exports =
  mongoose.models.Client || mongoose.model("Client", clientSchema);
