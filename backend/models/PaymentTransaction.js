const mongoose = require("mongoose");

const paymentTransactionSchema = new mongoose.Schema(
  {
    contract: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Contract",
      required: true,
      index: true
    },
    milestoneId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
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
    amountPaise: {
      type: Number,
      required: true,
      min: 10000
    },
    reference: {
      type: String,
      required: true,
      trim: true,
      minlength: 6,
      maxlength: 80
    },
    screenshotUrl: {
      type: String,
      default: "",
      trim: true,
      maxlength: 2048
    },
    note: {
      type: String,
      default: "",
      trim: true,
      maxlength: 500
    },
    status: {
      type: String,
      enum: ["pending_confirmation", "paid", "disputed"],
      default: "pending_confirmation",
      index: true
    },
    disputeReason: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000
    },
    confirmedAt: {
      type: Date,
      default: null
    },
    disputedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

paymentTransactionSchema.index({ reference: 1 }, { unique: true });
paymentTransactionSchema.index({ contract: 1, milestoneId: 1 }, { unique: true });

module.exports =
  mongoose.models.PaymentTransaction ||
  mongoose.model("PaymentTransaction", paymentTransactionSchema);
