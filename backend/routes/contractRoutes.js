const express = require("express");
const rateLimit = require("express-rate-limit");
const requireClient = require("../middleware/requireClient");
const requireFreelancer = require("../middleware/requireFreelancer");
const controller = require("../controllers/contractController");

const paymentLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many payment requests. Wait a minute and try again."
  }
});

function createContractRouter(role) {
  const router = express.Router();
  router.use(role === "client" ? requireClient : requireFreelancer);
  router.use((req, _res, next) => {
    const account = role === "client" ? req.client : req.freelancer;
    req.account = { id: account.id, role };
    next();
  });

  router.get("/conversations/:conversationId", controller.getConversationContract);
  if (role === "freelancer") {
    router.get("/reviews", controller.listFreelancerReviews);
    router.get("/payments/history", controller.listFreelancerPayments);
  }
  if (role === "client") {
    router.get("/payments/history", controller.listClientPayments);
    router.post(
      "/conversations/:conversationId",
      controller.createContract
    );
    router.get(
      "/:contractId/milestones/:milestoneId/payment-qr",
      controller.getContractPaymentQr
    );
    router.post(
      "/:contractId/milestones/:milestoneId/payments",
      paymentLimiter,
      controller.submitMilestonePayment
    );
    router.post(
      "/:contractId/milestones/:milestoneId/dispute",
      paymentLimiter,
      controller.disputeMilestonePayment
    );
    router.get(
      "/:contractId/payment-qr",
      controller.getContractPaymentQr
    );
    router.post(
      "/:contractId/payment-sent",
      paymentLimiter,
      controller.markContractPaymentSent
    );
    router.post(
      "/:contractId/milestones/:milestoneId/approve",
      controller.approveMilestone
    );
    router.post("/:contractId/reviews", controller.createReview);
  } else {
    router.post("/:contractId/accept", controller.acceptContract);
    router.post(
      "/:contractId/milestones/:milestoneId/payment-confirmed",
      paymentLimiter,
      controller.confirmMilestonePayment
    );
    router.post(
      "/:contractId/milestones/:milestoneId/dispute",
      paymentLimiter,
      controller.disputeMilestonePayment
    );
    router.post(
      "/:contractId/milestones/:milestoneId/submit",
      controller.submitMilestone
    );
    router.post(
      "/:contractId/payment-received",
      paymentLimiter,
      controller.confirmPaymentReceived
    );
  }
  return router;
}

module.exports = createContractRouter;
