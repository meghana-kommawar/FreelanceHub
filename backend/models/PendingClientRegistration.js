const mongoose = require("mongoose");

const pendingClientRegistrationSchema = new mongoose.Schema(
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
      lowercase: true,
      trim: true,
      unique: true
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      unique: true
    },
    githubUrl: {
      type: String,
      trim: true
    },
    linkedinUrl: {
      type: String,
      trim: true
    },
    passwordHash: {
      type: String,
      required: true
    },
    emailVerified: {
      type: Boolean,
      default: false
    },
    emailOtpHash: {
      type: String,
      default: null
    },
    emailOtpExpiresAt: {
      type: Date,
      default: null
    },
    emailOtpAttempts: {
      type: Number,
      default: 0
    },
    emailOtpSentAt: {
      type: Date,
      default: null
    },
    expiresAt: {
      type: Date,
      required: true
    }
  },
  { timestamps: true }
);

pendingClientRegistrationSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

module.exports =
  mongoose.models.PendingClientRegistration ||
  mongoose.model("PendingClientRegistration", pendingClientRegistrationSchema);
