const mongoose = require("mongoose");

const contactMessageSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 30, default: "" },
    userType: {
      type: String,
      required: true,
      enum: ["client", "freelancer", "visitor"]
    },
    category: {
      type: String,
      required: true,
      enum: ["general", "registration", "login", "verification", "project", "payment", "technical", "other", "freelancer-verification", "account-assistance", "technical-support", "general-enquiry"]
    },
    subject: { type: String, required: true, trim: true, maxlength: 150 },
    message: { type: String, required: true, trim: true, minlength: 10, maxlength: 1000 },
    status: {
      type: String,
      enum: ["submitted", "reviewing", "resolved"],
      default: "submitted"
    },
    emailSent: { type: Boolean, default: false }
  },
  { timestamps: true }
);

contactMessageSchema.index({ status: 1, createdAt: -1 });

module.exports =
  mongoose.models.ContactMessage || mongoose.model("ContactMessage", contactMessageSchema);
