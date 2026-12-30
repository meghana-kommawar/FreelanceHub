const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");
const { getJwtSecret } = require("../utils/clientAuthUtils");

async function requireAdmin(req, res, next) {
  const authorization = req.headers.authorization || "";
  const token = authorization.startsWith("Bearer ")
    ? authorization.slice(7)
    : "";

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Administrator sign-in is required."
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
      message: "Administrator session is invalid or expired."
    });
  }

  if (payload.role !== "admin" || !payload.sub) {
    return res.status(403).json({
      success: false,
      message: "Administrator access is required."
    });
  }

  try {
    const admin = await Admin.findById(payload.sub).select(
      "_id name email role isActive authVersion notificationPreferences"
    );
    if (
      !admin ||
      !admin.isActive ||
      admin.role !== "admin" ||
      Number(payload.authVersion || 0) !== admin.authVersion
    ) {
      return res.status(403).json({
        success: false,
        message: "Administrator access is no longer active."
      });
    }

    req.admin = admin;
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = requireAdmin;
