const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const OTP_PATTERN = /^\d{6}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function maskEmail(value) {
  const email = normalizeEmail(value);
  const atIndex = email.lastIndexOf("@");

  if (atIndex <= 0 || atIndex === email.length - 1) {
    return "[invalid email]";
  }

  return `${email[0]}***@${email.slice(atIndex + 1)}`;
}

function logEmailDiagnostic(event, details = {}) {
  if (process.env.NODE_ENV !== "development") {
    return;
  }

  const safeDetails = {};
  for (const field of ["incomingEmail", "storedEmail", "recipient"]) {
    if (details[field] !== undefined && details[field] !== null) {
      safeDetails[field] = maskEmail(details[field]);
    }
  }
  for (const field of [
    "matchingAccountFound",
    "clientAccountFound",
    "emailVerified",
    "resendCooldownActive",
    "registrationStillPending",
    "emailDomainMismatch",
    "accepted",
    "rejected"
  ]) {
    if (details[field] !== undefined) {
      safeDetails[field] = Boolean(details[field]);
    }
  }
  const accountStatuses = [
    "account-not-found",
    "client-account-unverified",
    "verified-client-account",
    "pending-client-registration",
    "expired-client-registration",
    "freelancer-account",
    "pending-freelancer-registration",
    "expired-freelancer-registration",
    "email-domain-mismatch",
    "diagnosis-incomplete"
  ];
  if (accountStatuses.includes(details.accountStatus)) {
    safeDetails.accountStatus = details.accountStatus;
  }
  const accountTypes = [
    "none",
    "client",
    "pending-client-registration",
    "freelancer",
    "pending-freelancer-registration"
  ];
  if (accountTypes.includes(details.accountType)) {
    safeDetails.accountType = details.accountType;
  }
  for (const field of [
    "smtpMessageId",
    "errorName",
    "errorCode",
    "smtpResponseCode",
    "errorMessage"
  ]) {
    if (details[field] !== undefined) {
      let value = String(details[field]).slice(0, 300);
      value = value.replace(
        /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
        (email) => maskEmail(email)
      );
      if (field === "errorMessage") {
        value = value.replace(/\b\d{6}\b/g, "[redacted]");
        value = value.replace(
          /\b(password|pass|token|otp|secret|credential)s?\b[^,;\r\n]*/gi,
          "$1=[redacted]"
        );
      }
      safeDetails[field] = value;
    }
  }

  console.info(`[email-debug] ${event}`, safeDetails);
}

function getSafeErrorDetails(error) {
  const errorCode = /^[A-Z0-9_-]{1,40}$/i.test(String(error.code || ""))
    ? error.code
    : undefined;

  return {
    errorName: error.name,
    errorCode,
    smtpResponseCode: error.responseCode,
    errorMessage: error.message || "Email delivery failed"
  };
}

function logSafeError(event, error) {
  logEmailDiagnostic(event, getSafeErrorDetails(error));
}

function logEmailDeliveryError(event, recipient, error) {
  logEmailDiagnostic(event, {
    recipient,
    ...getSafeErrorDetails(error)
  });
}

function normalizePhone(value) {
  return String(value || "")
    .trim()
    .replace(/[()\s.-]/g, "");
}

function isValidEmail(value) {
  return EMAIL_PATTERN.test(normalizeEmail(value));
}

function normalizeProfileUrl(value, allowedHosts) {
  if (
    value === undefined ||
    value === null ||
    (typeof value === "string" && !value.trim())
  ) {
    return "";
  }

  if (typeof value !== "string") {
    return null;
  }

  let url;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }

  if (
    url.protocol !== "https:" ||
    !allowedHosts.includes(url.hostname.toLowerCase()) ||
    url.pathname === "/" ||
    url.username ||
    url.password
  ) {
    return null;
  }

  url.hash = "";
  return url.toString().replace(/\/$/, "");
}

function validatePassword(value) {
  if (typeof value !== "string" || value.length < MIN_PASSWORD_LENGTH) {
    return `Password must contain at least ${MIN_PASSWORD_LENGTH} characters.`;
  }

  if (Buffer.byteLength(value, "utf8") > MAX_PASSWORD_BYTES) {
    return `Password must not exceed ${MAX_PASSWORD_BYTES} UTF-8 bytes.`;
  }

  return null;
}

function generateOtp() {
  return crypto.randomInt(0, 1000000).toString().padStart(6, "0");
}

function getOtpSecret() {
  const secret = process.env.OTP_SECRET || process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error(
      "OTP_SECRET or JWT_SECRET must contain at least 32 bytes."
    );
  }
  return secret;
}

function hashOtp(code, secret = getOtpSecret()) {
  return crypto.createHmac("sha256", secret).update(code).digest("hex");
}

function verifyOtp(code, expectedHash, secret = getOtpSecret()) {
  if (!OTP_PATTERN.test(String(code || "")) || !expectedHash) {
    return false;
  }

  const actualHash = Buffer.from(hashOtp(code, secret), "hex");
  const storedHash = Buffer.from(expectedHash, "hex");
  return (
    actualHash.length === storedHash.length &&
    crypto.timingSafeEqual(actualHash, storedHash)
  );
}

function getJwtSecret() {
  if (
    !process.env.JWT_SECRET ||
    Buffer.byteLength(process.env.JWT_SECRET, "utf8") < 32
  ) {
    throw new Error("JWT_SECRET must contain at least 32 bytes.");
  }
  return process.env.JWT_SECRET;
}

function createClientToken(clientId, authVersion = 0) {
  return createRoleToken("client", clientId, authVersion);
}

function createFreelancerToken(freelancerId, authVersion = 0) {
  return createRoleToken("freelancer", freelancerId, authVersion);
}

function createRoleToken(role, userId, authVersion = 0) {
  return jwt.sign(
    { role, authVersion },
    getJwtSecret(),
    {
      subject: String(userId),
      expiresIn: "1d",
      issuer: "freelancehub"
    }
  );
}

function getSessionCookie(req, cookieName) {
  const cookieHeader = req.headers.cookie || "";
  const cookiePrefix = `${cookieName}=`;
  const cookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(cookiePrefix));

  return cookie ? cookie.slice(cookiePrefix.length) : null;
}

function getClientSessionCookie(req) {
  return getSessionCookie(req, "freelancehub_client_session");
}

function getFreelancerSessionCookie(req) {
  return getSessionCookie(req, "freelancehub_freelancer_session");
}

function clientCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 24 * 60 * 60 * 1000
  };
}

function freelancerCookieOptions() {
  return clientCookieOptions();
}

function toPublicClient(client) {
  return {
    id: String(client._id),
    name: client.name,
    email: client.email,
    phone: client.phone,
    githubUrl: client.githubUrl || "",
    linkedinUrl: client.linkedinUrl || "",
    location: client.location || "",
    companyName: client.companyName || "",
    companyDescription: client.companyDescription || "",
    websiteUrl: client.websiteUrl || "",
    avatarUrl: client.avatarUrl || "",
    avatarUpdatedAt: client.avatarUpdatedAt || null,
    notificationPreferences: client.notificationPreferences || {},
    emailVerified: client.emailVerified,
    approvalStatus: client.approvalStatus || "approved"
  };
}

function toPublicFreelancer(freelancer) {
  return {
    id: String(freelancer._id),
    name: freelancer.name,
    email: freelancer.email,
    phone: freelancer.phone || "",
    location: freelancer.location || "",
    profileImageUpdatedAt: freelancer.profileImageUpdatedAt || null,
    skills: freelancer.skills,
    portfolioUrl: freelancer.portfolioUrl || "",
    professionalTitle: freelancer.professionalTitle || "",
    professionalSummary: freelancer.professionalSummary || "",
    experienceYears: freelancer.experienceYears || 0,
    githubUrl: freelancer.githubUrl || "",
    linkedinUrl: freelancer.linkedinUrl || "",
    certifications: freelancer.certifications || [],
    workSamples: freelancer.workSamples || [],
    hourlyRate: freelancer.hourlyRate ?? null,
    availability: freelancer.availability || "available",
    notificationPreferences: freelancer.notificationPreferences || {
      projectUpdates: true,
      messages: true,
      emailNotifications: true,
      projectRecommendations: true,
      applicationUpdates: true,
      taskUpdates: true,
      paymentNotifications: true
    },
    emailVerified: freelancer.emailVerified,
    approvalStatus: freelancer.approvalStatus || "pending"
  };
}

module.exports = {
  OTP_PATTERN,
  normalizeEmail,
  maskEmail,
  logEmailDiagnostic,
  logSafeError,
  logEmailDeliveryError,
  normalizePhone,
  isValidEmail,
  normalizeProfileUrl,
  validatePassword,
  generateOtp,
  hashOtp,
  verifyOtp,
  getJwtSecret,
  createClientToken,
  createFreelancerToken,
  getClientSessionCookie,
  getFreelancerSessionCookie,
  clientCookieOptions,
  freelancerCookieOptions,
  toPublicClient,
  toPublicFreelancer
};
