const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
  {
    contract: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contract",
      required: true,
      index: true
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      required: true,
      index: true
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
    milestoneId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000
    },
    priority: {
      type: String,
      enum: ["low", "medium", "high"],
      default: "medium"
    },
    status: {
      type: String,
      enum: ["todo", "in_progress", "submitted", "changes_requested", "completed"],
      default: "todo",
      index: true
    },
    deadline: {
      type: Date,
      required: true
    },
    submissionNote: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2000
    },
    reviewNote: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000
    },
    submittedAt: {
      type: Date,
      default: null
    },
    reviewedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

taskSchema.index({ contract: 1, milestoneId: 1, createdAt: -1 });

module.exports = mongoose.models.Task || mongoose.model("Task", taskSchema);
