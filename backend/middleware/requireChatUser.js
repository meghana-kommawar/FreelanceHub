const jwt = require("jsonwebtoken");
const Client = require("../models/Client");
const Freelancer = require("../models/Freelancer");
const {
  getClientSessionCookie,
  getFreelancerSessionCookie,
  getJwtSecret
} = require("../utils/clientAuthUtils");

async function authenticateChatUser(req, requiredRole) {
  const clientToken = getClientSessionCookie(req);
  const freelancerToken = getFreelancerSessionCookie(req);
  const role =
    requiredRole ||
    (clientToken && !freelancerToken
      ? "client"
      : freelancerToken && !clientToken
        ? "freelancer"
        : null);
  const token = role === "client" ? clientToken : freelancerToken;

  if (!token || !role) {
    return null;
  }

  const payload = jwt.verify(token, getJwtSecret(), {
    issuer: "freelancehub",
    algorithms: ["HS256"]
  });
  if (!payload.sub || payload.role !== role) {
    return null;
  }

  const accountModel = role === "client" ? Client : Freelancer;
  const account = await accountModel
    .findById(payload.sub)
    .select("_id approvalStatus isBlocked authVersion");

  if (
    !account ||
    account.isBlocked ||
    account.approvalStatus !== "approved" ||
    payload.authVersion !== account.authVersion ||
    (role === "client" && !clientToken) ||
    (role === "freelancer" && !freelancerToken)
  ) {
    return null;
  }

  return { id: String(account._id), role };
}

async function requireChatUser(req, res, next, requiredRole) {
  try {
    const user = await authenticateChatUser(req, requiredRole);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Please sign in with an approved account to continue."
      });
    }
    req.chatUser = user;
    return next();
  } catch (error) {
    if (error.message.startsWith("JWT_SECRET must")) {
      return next(error);
    }
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Your session has expired. Please sign in again."
      });
    }
    return next(error);
  }
}

module.exports = { authenticateChatUser, requireChatUser };
