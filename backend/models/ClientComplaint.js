const mongoose = require("mongoose");

const clientComplaintSchema = new mongoose.Schema(
  {
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      required: true,
      index: true
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      default: null
    },
    freelancer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Freelancer",
      default: null
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120
    },
    category: {
      type: String,
      enum: [
        "account",
        "project",
        "payment",
        "conduct",
        "other",
        "payment_issue",
        "project_delay",
        "freelancer_behaviour",
        "work_quality",
        "technical_problem"
      ],
      default: "other"
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000
    },
    attachments: {
      type: [{ type: String, trim: true, maxlength: 2048 }],
      default: []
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
  mongoose.models.ClientComplaint ||
  mongoose.model("ClientComplaint", clientComplaintSchema);
