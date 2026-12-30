const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
  {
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
    initiatedBy: {
      type: String,
      enum: ["client", "freelancer"],
      default: "freelancer"
    },
    applicationStatus: {
      type: String,
      enum: ["pending", "accepted", "rejected"],
      default: null
    },
    proposalAmount: {
      type: Number,
      min: 100,
      max: 10000000,
      default: null
    },
    proposalTimeline: {
      type: String,
      trim: true,
      maxlength: 120,
      default: ""
    },
    coverLetter: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: ""
    }
  },
  { timestamps: true }
);

conversationSchema.index(
  { project: 1, freelancer: 1 },
  { unique: true }
);

module.exports =
  mongoose.models.Conversation ||
  mongoose.model("Conversation", conversationSchema);
