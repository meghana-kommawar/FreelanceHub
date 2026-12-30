const mongoose = require("mongoose");

const milestoneSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 10000
    },
    status: {
      type: String,
      enum: ["locked", "in_progress", "submitted", "approved", "payment_sent", "paid"],
      default: "locked"
    },
    paymentStatus: {
      type: String,
      enum: ["locked", "ready_to_pay", "pending_confirmation", "paid", "disputed"],
      default: "locked"
    },
    paymentReference: {
      type: String,
      default: "",
      trim: true,
      maxlength: 80
    },
    paymentNote: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500
    },
    paymentScreenshotUrl: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2048
    },
    submissionNote: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000
    },
    submittedAt: {
      type: Date,
      default: null
    },
    approvedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

const contractSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
      unique: true,
      index: true
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      required: true,
      index: true
    },
    freelancer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Freelancer",
      required: true,
      index: true
    },
    status: {
      type: String,
      enum: [
        "awaiting_freelancer",
        "active",
        "payment_sent",
        "completed",
        "cancelled"
      ],
      default: "awaiting_freelancer",
      index: true
    },
    totalAmountPaise: {
      type: Number,
      min: 10000,
      default: null
    },
    paymentSentAt: {
      type: Date,
      default: null
    },
    paymentReceivedAt: {
      type: Date,
      default: null
    },
    milestones: {
      type: [milestoneSchema],
      validate: {
        validator: (milestones) => milestones.length > 0 && milestones.length <= 20,
        message: "A contract must have between 1 and 20 milestones."
      }
    }
  },
  { timestamps: true }
);

contractSchema.index({ project: 1, createdAt: -1 });

module.exports =
  mongoose.models.Contract || mongoose.model("Contract", contractSchema);
