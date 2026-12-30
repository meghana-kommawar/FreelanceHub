const mongoose = require("mongoose");

const freelancerSchema = new mongoose.Schema(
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
    skills: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 500
    },
    professionalTitle: {
      type: String,
      default: "",
      trim: true,
      maxlength: 120
    },
    phone: {
      type: String,
      default: "",
      trim: true,
      maxlength: 20
    },
    location: {
      type: String,
      default: "",
      trim: true,
      maxlength: 120
    },
    profileImage: {
      type: Buffer,
      default: null,
      select: false
    },
    profileImageContentType: {
      type: String,
      enum: ["image/png", "image/jpeg", ""],
      default: "",
      select: false
    },
    profileImageUpdatedAt: {
      type: Date,
      default: null
    },
    professionalSummary: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2500
    },
    experienceYears: {
      type: Number,
      default: 0,
      min: 0,
      max: 60
    },
    githubUrl: {
      type: String,
      default: "",
      trim: true
    },
    linkedinUrl: {
      type: String,
      default: "",
      trim: true
    },
    certifications: {
      type: [
        {
          name: { type: String, required: true, trim: true, maxlength: 120 },
          issuer: { type: String, default: "", trim: true, maxlength: 120 },
          year: { type: Number, default: null, min: 1950, max: 2100 },
          url: { type: String, default: "", trim: true }
        }
      ],
      default: []
    },
    workSamples: {
      type: [
        {
          title: { type: String, required: true, trim: true, maxlength: 120 },
          description: { type: String, default: "", trim: true, maxlength: 500 },
          url: { type: String, required: true, trim: true, maxlength: 2048 }
        }
      ],
      default: []
    },
    hourlyRate: {
      type: Number,
      default: null,
      min: 0,
      max: 10000000
    },
    availability: {
      type: String,
      enum: ["available", "limited", "unavailable"],
      default: "available"
    },
    notificationPreferences: {
      projectUpdates: { type: Boolean, default: true },
      messages: { type: Boolean, default: true },
      emailNotifications: { type: Boolean, default: true },
      projectRecommendations: { type: Boolean, default: true },
      applicationUpdates: { type: Boolean, default: true },
      taskUpdates: { type: Boolean, default: true },
      paymentNotifications: { type: Boolean, default: true }
    },
    portfolioUrl: {
      type: String,
      default: "",
      trim: true
    },
    paymentQrImage: {
      type: Buffer,
      default: null,
      select: false,
    },
    paymentQrContentType: {
      type: String,
      enum: ["image/png", "image/jpeg", ""],
      default: "",
      select: false
    },
    paymentQrUploadedAt: {
      type: Date,
      default: null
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
      default: "pending",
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
  mongoose.models.Freelancer ||
  mongoose.model("Freelancer", freelancerSchema);
