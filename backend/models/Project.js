const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Client",
      required: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 120
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 30,
      maxlength: 5000
    },
    budget: {
      type: Number,
      required: true,
      min: 1,
      max: 10000000
    },
    minimumBudget: {
      type: Number,
      min: 1,
      max: 10000000,
      default: null
    },
    maximumBudget: {
      type: Number,
      min: 1,
      max: 10000000,
      default: null
    },
    timeline: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    requiredSkills: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ""
    },
    deadline: {
      type: Date,
      default: null
    },
    experienceLevel: {
      type: String,
      enum: ["beginner", "intermediate", "expert"],
      default: "beginner"
    },
    attachments: {
      type: [{ type: String, trim: true, maxlength: 2048 }],
      default: []
    },
    freelancerCount: {
      type: Number,
      min: 1,
      max: 20,
      default: 1
    },
    contractPlanLockId: {
      type: String,
      default: "",
      select: false
    },
    contractPlanLockAt: {
      type: Date,
      default: null,
      select: false
    },
    status: {
      type: String,
      enum: ["open", "paused", "closed"],
      default: "open"
    }
  },
  { timestamps: true }
);

projectSchema.index({ client: 1, createdAt: -1 });

module.exports =
  mongoose.models.Project || mongoose.model("Project", projectSchema);
