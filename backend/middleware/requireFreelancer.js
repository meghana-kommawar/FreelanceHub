const jwt = require("jsonwebtoken");
const Freelancer = require("../models/Freelancer");
const {
  getFreelancerSessionCookie,
  getJwtSecret,
  toPublicFreelancer
} = require("../utils/clientAuthUtils");

async function requireFreelancer(req, res, next) {
  const token = getFreelancerSessionCookie(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Please sign in to continue."
    });
  }

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret(), {
      issuer: "freelancehub",
      algorithms: ["HS256"]
    });
  } catch (error) {
    if (error.message.startsWith("JWT_SECRET must")) {
      return next(error);
    }

    return res.status(401).json({
      success: false,
      message: "Your session has expired. Please sign in again."
    });
  }

  if (payload.role !== "freelancer" || !payload.sub) {
    return res.status(401).json({
      success: false,
      message: "Please sign in to continue."
    });
  }

  try {
    const freelancer = await Freelancer.findById(payload.sub).select(
      "_id name email skills professionalTitle professionalSummary experienceYears " +
      "portfolioUrl githubUrl linkedinUrl hourlyRate availability location profileImageUpdatedAt notificationPreferences " +
      "emailVerified approvalStatus isBlocked authVersion"
    );

    if (!freelancer || payload.authVersion !== freelancer.authVersion) {
      return res.status(401).json({
        success: false,
        message: "Your session is no longer valid. Please sign in again."
      });
    }

    if (freelancer.isBlocked || freelancer.approvalStatus !== "approved") {
      return res.status(403).json({
        success: false,
        message: freelancer.isBlocked
          ? "Your account access is suspended. Please contact support."
          : "Your account must be approved by an administrator."
      });
    }

    req.freelancer = toPublicFreelancer(freelancer);
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = requireFreelancer;
