const jwt = require("jsonwebtoken");
const Client = require("../models/Client");
const {
  getClientSessionCookie,
  getJwtSecret,
  toPublicClient
} = require("../utils/clientAuthUtils");

async function requireClient(req, res, next) {
  const token = getClientSessionCookie(req);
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

  if (payload.role !== "client" || !payload.sub) {
    return res.status(401).json({
      success: false,
      message: "Please sign in to continue."
    });
  }

  try {
    const client = await Client.findById(payload.sub).select(
      "_id name email phone githubUrl linkedinUrl location companyName companyDescription websiteUrl avatarUrl avatarUpdatedAt notificationPreferences emailVerified approvalStatus isBlocked authVersion"
    );

    if (!client || payload.authVersion !== client.authVersion) {
      return res.status(401).json({
        success: false,
        message: "Your session is no longer valid. Please sign in again."
      });
    }

    if (client.isBlocked || client.approvalStatus === "rejected") {
      return res.status(403).json({
        success: false,
        message: client.isBlocked
          ? "Your account access is suspended. Please contact support."
          : "Your account has been blocked. Please contact support."
      });
    }

    req.client = toPublicClient(client);
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = requireClient;
