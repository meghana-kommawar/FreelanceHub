const mongoose = require("mongoose");

const freelancerComplaintSchema = new mongoose.Schema(
  {
    freelancer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Freelancer",
      required: true,
      index: true
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      default: null,
      index: true
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      default: null,
      index: true
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    category: {
      type: String,
      enum: ["account", "project", "payment", "conduct", "technical", "other"],
      default: "other"
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000
    },
    attachmentUrl: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2048
    },
    status: {
      type: String,
      enum: ["submitted", "reviewing", "resolved"],
      default: "submitted",
      index: true
    },
    adminResponse: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000
    },
    reviewedAt: {
      type: Date,
      default: null
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null
    }
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.FreelancerComplaint ||
  mongoose.model("FreelancerComplaint", freelancerComplaintSchema);
