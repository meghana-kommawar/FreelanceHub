const mongoose = require("mongoose");

const siteFeedbackSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    userType: {
      type: String,
      required: true,
      enum: ["client", "freelancer", "visitor"]
    },
    category: {
      type: String,
      required: true,
      enum: ["general", "website", "feature", "technical", "support", "other"]
    },
    rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
    message: { type: String, required: true, trim: true, minlength: 10, maxlength: 1000 },
    reviewedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

siteFeedbackSchema.index({ reviewedAt:  1, createdAt: -1 });

module.exports =
  mongoose.models.SiteFeedback || mongoose.model("SiteFeedback", siteFeedbackSchema);
