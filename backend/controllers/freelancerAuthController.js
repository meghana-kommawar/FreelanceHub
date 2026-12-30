const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const Freelancer = require("../models/Freelancer");
const PendingFreelancerRegistration = require("../models/PendingFreelancerRegistration");
const {
  createFreelancerToken,
  freelancerCookieOptions,
  generateOtp,
  hashOtp,
  isValidEmail,
  normalizeEmail,
  normalizePhone,
  normalizeProfileUrl,
  OTP_PATTERN,
  toPublicFreelancer,
  validatePassword,
  verifyOtp
} = require("../utils/clientAuthUtils");
const {
  sendEmailOtp
} = require("../services/emailService");
const { createPasswordResetHandlers } = require("./passwordResetController");
const { createAdminNotification } = require("../services/notificationService");

const OTP_LIFETIME_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const REGISTRATION_LIFETIME_MS = 30 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const EMAIL_OTP_FIELDS = {
  verified: "emailVerified",
  hash: "emailOtpHash",
  expiresAt: "emailOtpExpiresAt",
  attempts: "emailOtpAttempts",
  sentAt: "emailOtpSentAt"
};
const { forgotPassword, resetPassword } = createPasswordResetHandlers({
  Model: Freelancer,
  passwordField: "passwordHash",
  accountFilter: { emailVerified: true },
  clearSession(res) {
    const { maxAge: _maxAge, ...options } = freelancerCookieOptions();
    res.clearCookie("freelancehub_freelancer_session", options);
  }
});

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function reportError(res, context, error) {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A freelancer account already uses that email address."
    });
  }

  if (error.status) {
    return res.status(error.status).json({
      success: false,
      message: error.message
    });
  }

  console.error(`${context}:`, error.message || error);
  return res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again."
  });
}

function logDeliveryError(error) {
  console.error("Freelancer email OTP delivery failed:", error.message || error);
}

function normalizePortfolioUrl(value) {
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

  if (url.protocol !== "https:" || url.username || url.password) {
    return null;
  }

  return url.toString().replace(/\/$/, "");
}

function normalizeProfileList(value, kind) {
  if (!Array.isArray(value) || value.length > (kind === "certification" ? 20 : 12)) {
    return null;
  }

  const result = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const title = String(kind === "certification" ? item.name || "" : item.title || "").trim();
    const description = String(
      kind === "certification" ? item.issuer || "" : item.description || ""
    ).trim();
    const url = normalizePortfolioUrl(item.url);
    if (
      !title ||
      title.length > 120 ||
      description.length > (kind === "certification" ? 120 : 500) ||
      url === null
    ) {
      return null;
    }

    if (kind === "certification") {
      const year =
        item.year === "" || item.year === undefined || item.year === null
          ? null
          : Number(item.year);
      if (year !== null && (!Number.isInteger(year) || year < 1950 || year > 2100)) {
        return null;
      }
      result.push({ name: title, issuer: description, year, url });
    } else {
      if (!url) return null;
      result.push({ title, description, url });
    }
  }
  return result;
}

function serializeFreelancerProfile(freelancer) {
  return {
    id: String(freelancer._id),
    name: freelancer.name,
    email: freelancer.email,
    emailVerified: freelancer.emailVerified,
    phone: freelancer.phone || "",
    location: freelancer.location || "",
    profileImageUpdatedAt: freelancer.profileImageUpdatedAt || null,
    skills: freelancer.skills,
    professionalTitle: freelancer.professionalTitle || "",
    professionalSummary: freelancer.professionalSummary || "",
    experienceYears: freelancer.experienceYears || 0,
    portfolioUrl: freelancer.portfolioUrl || "",
    githubUrl: freelancer.githubUrl || "",
    linkedinUrl: freelancer.linkedinUrl || "",
    certifications: freelancer.certifications || [],
    workSamples: freelancer.workSamples || [],
    hourlyRate: freelancer.hourlyRate,
    availability: freelancer.availability || "available",
    hasPaymentQr: Boolean(freelancer.paymentQrUploadedAt),
    notificationPreferences: freelancer.notificationPreferences || {
      projectUpdates: true,
      messages: true,
      emailNotifications: true,
      projectRecommendations: true,
      applicationUpdates: true,
      taskUpdates: true,
      paymentNotifications: true
    }
  };
}

async function deliverRegistrationEmailCode(registrationId) {
  const now = new Date();
  const code = generateOtp();
  const codeHash = hashOtp(code);

  const registration = await PendingFreelancerRegistration.findOneAndUpdate(
    {
      _id: registrationId,
      expiresAt: { $gt: now },
      [EMAIL_OTP_FIELDS.verified]: false,
      $or: [
        { [EMAIL_OTP_FIELDS.sentAt]: null },
        {
          [EMAIL_OTP_FIELDS.sentAt]: {
            $lte: new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS)
          }
        }
      ]
    },
    {
      $set: {
        [EMAIL_OTP_FIELDS.hash]: codeHash,
        [EMAIL_OTP_FIELDS.expiresAt]: new Date(now.getTime() + OTP_LIFETIME_MS),
        [EMAIL_OTP_FIELDS.attempts]: 0,
        [EMAIL_OTP_FIELDS.sentAt]: now,
        expiresAt: new Date(now.getTime() + REGISTRATION_LIFETIME_MS)
      }
    },
    { returnDocument: "after" }
  );

  if (!registration) {
    const current = await PendingFreelancerRegistration.findById(
      registrationId
    ).select("emailVerified expiresAt");

    if (!current || current.expiresAt <= now) {
      return "expired";
    }

    return current.emailVerified ? "verified" : "waiting";
  }

  try {
    await sendEmailOtp(registration.email, code);
    console.log("Freelancer email OTP delivered successfully.");
    return "sent";
  } catch (error) {
    logDeliveryError(error);
    await PendingFreelancerRegistration.updateOne(
      { _id: registrationId, emailOtpHash: codeHash },
      { $set: { emailOtpSentAt: null } }
    );
    return "failed";
  }
}

async function createFreelancerFromRegistration(registrationId, app) {
  const registration = await PendingFreelancerRegistration.findById(
    registrationId
  );

  if (!registration || registration.expiresAt <= new Date()) {
    throw httpError(410, "Registration expired. Please start again.");
  }

  if (!registration.emailVerified) {
    return null;
  }

  const existingFreelancer = await Freelancer.findOne({
    email: registration.email
  }).select("_id");

  if (existingFreelancer) {
    await PendingFreelancerRegistration.deleteOne({
      _id: registration._id
    });
    throw httpError(
      409,
      "A freelancer account already uses that email address."
    );
  }

  const freelancer = await Freelancer.create({
    name: registration.name,
    email: registration.email,
    skills: registration.skills,
    portfolioUrl: registration.portfolioUrl,
    passwordHash: registration.passwordHash,
    emailVerified: true,
    approvalStatus: "pending"
  });
  await createAdminNotification(app, {
    title: "New freelancer registration",
    detail: `${freelancer.name} verified their email and is awaiting approval.`,
    type: "freelancer_registration",
    href: "/admin/approvals",
    metadata: { freelancerId: String(freelancer._id) }
  });

  await PendingFreelancerRegistration.deleteOne({
    _id: registration._id
  });

  return toPublicFreelancer(freelancer);
}

async function startRegistration(req, res) {
  try {
    const body = req.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = normalizeEmail(body.email);
    const skills = typeof body.skills === "string" ? body.skills.trim() : "";
    const portfolioUrl = normalizePortfolioUrl(body.portfolioUrl);
    const passwordError = validatePassword(body.password);

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Name must be between 2 and 100 characters."
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address."
      });
    }

    if (skills.length < 2 || skills.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Enter your skills (2 to 500 characters)."
      });
    }

    if (portfolioUrl === null) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid HTTPS portfolio URL."
      });
    }

    if (passwordError) {
      return res.status(400).json({
        success: false,
        message: passwordError
      });
    }

    const existingFreelancer = await Freelancer.findOne({ email }).select("_id");
    if (existingFreelancer) {
      return res.status(409).json({
        success: false,
        message: "A freelancer account already uses that email address."
      });
    }

    let registration = await PendingFreelancerRegistration.findOne({ email });
    if (registration && registration.expiresAt <= new Date()) {
      await PendingFreelancerRegistration.deleteOne({ _id: registration._id });
      registration = null;
    }

    const passwordHash = await bcrypt.hash(body.password, 12);

    if (!registration) {
      registration = new PendingFreelancerRegistration({
        name,
        email,
        skills,
        portfolioUrl,
        passwordHash,
        expiresAt: new Date(Date.now() + REGISTRATION_LIFETIME_MS)
      });
    } else {
      registration.name = name;
      registration.skills = skills;
      registration.portfolioUrl = portfolioUrl;
      registration.passwordHash = passwordHash;
    }

    await registration.save();

    if (registration.emailVerified) {
      const freelancer = await createFreelancerFromRegistration(
        registration._id,
        req.app
      );
      return res.status(201).json({
        success: true,
        registrationComplete: Boolean(freelancer),
        registrationId: String(registration._id),
        emailVerified: true,
        freelancer,
        message:
          "Your email is verified. Your account is pending admin approval."
      });
    }

    const deliveryStatus = await deliverRegistrationEmailCode(registration._id);
    const expired = deliveryStatus === "expired";
    const failed = deliveryStatus === "failed";

    return res.status(expired ? 410 : failed ? 503 : 201).json({
      success: !failed && !expired,
      registrationId: String(registration._id),
      emailVerified: registration.emailVerified,
      delivery: { email: deliveryStatus },
      message: expired
        ? "Registration expired. Please start again."
        : failed
          ? "The email verification code could not be delivered. Please try again."
          : "Email verification code sent."
    });
  } catch (error) {
    return reportError(res, "Freelancer registration failed", error);
  }
}

async function resendEmailCode(req, res) {
  try {
    const { registrationId } = req.body || {};

    if (!mongoose.isValidObjectId(registrationId)) {
      return res.status(400).json({
        success: false,
        message: "Registration session is invalid. Please start again."
      });
    }

    const registration = await PendingFreelancerRegistration.findById(
      registrationId
    );

    if (!registration || registration.expiresAt <= new Date()) {
      return res.status(410).json({
        success: false,
        message: "Registration expired. Please start again."
      });
    }

    const status = await deliverRegistrationEmailCode(registration._id);
    if (status === "expired") {
      return res.status(410).json({
        success: false,
        message: "Registration expired. Please start again."
      });
    }

    if (status === "failed") {
      return res.status(503).json({
        success: false,
        message: "The verification code could not be delivered. Please retry."
      });
    }

    return res.status(200).json({
      success: true,
      sent: status === "sent",
      message:
        status === "verified"
          ? "This email address is already verified."
          : status === "waiting"
            ? "Please wait before requesting another code."
            : "A new verification code was sent."
    });
  } catch (error) {
    return reportError(res, "Freelancer OTP resend failed", error);
  }
}

async function verifyEmailCode(req, res) {
  try {
    const { registrationId, code } = req.body || {};

    if (!mongoose.isValidObjectId(registrationId)) {
      return res.status(400).json({
        success: false,
        message: "Registration session is invalid. Please start again."
      });
    }

    if (!OTP_PATTERN.test(String(code || ""))) {
      return res.status(400).json({
        success: false,
        message: "Enter the 6-digit verification code."
      });
    }

    const registration = await PendingFreelancerRegistration.findById(
      registrationId
    );

    if (!registration || registration.expiresAt <= new Date()) {
      return res.status(410).json({
        success: false,
        message: "Registration expired. Please start again."
      });
    }

    if (registration.emailVerified) {
      const freelancer = await createFreelancerFromRegistration(registrationId, req.app);
      return res.status(200).json({
        success: true,
        emailVerified: true,
        completed: Boolean(freelancer),
        freelancer,
        message:
          "Your email is verified. Your account is pending admin approval."
      });
    }

    if (
      !registration.emailOtpHash ||
      !registration.emailOtpExpiresAt ||
      registration.emailOtpExpiresAt <= new Date()
    ) {
      return res.status(400).json({
        success: false,
        message: "That code is invalid or expired. Request a new code."
      });
    }

    if (registration.emailOtpAttempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: "Too many incorrect codes. Request a new code."
      });
    }

    if (!verifyOtp(code, registration.emailOtpHash)) {
      const update = await PendingFreelancerRegistration.updateOne(
        {
          _id: registration._id,
          emailOtpHash: registration.emailOtpHash,
          emailVerified: false,
          emailOtpAttempts: { $lt: MAX_OTP_ATTEMPTS }
        },
        { $inc: { emailOtpAttempts: 1 } }
      );

      const attempts = registration.emailOtpAttempts + 1;
      const rateLimited = update.matchedCount === 0 || attempts >= MAX_OTP_ATTEMPTS;

      return res.status(rateLimited ? 429 : 400).json({
        success: false,
        message: rateLimited
          ? "Too many incorrect codes. Request a new code."
          : "That verification code is incorrect."
      });
    }

    const verifiedRegistration =
      await PendingFreelancerRegistration.findOneAndUpdate(
        {
          _id: registration._id,
          emailOtpHash: registration.emailOtpHash,
          emailOtpExpiresAt: { $gt: new Date() },
          emailOtpAttempts: { $lt: MAX_OTP_ATTEMPTS },
          emailVerified: false
        },
        {
          $set: {
            emailVerified: true,
            emailOtpHash: null,
            emailOtpExpiresAt: null,
            emailOtpAttempts: 0
          }
        },
        { returnDocument: "after" }
      );

    if (!verifiedRegistration) {
      return res.status(400).json({
        success: false,
        message: "That code is invalid or expired. Request a new code."
      });
    }

    const freelancer = await createFreelancerFromRegistration(registrationId, req.app);
    return res.status(200).json({
      success: true,
      emailVerified: true,
      completed: Boolean(freelancer),
      freelancer,
      message:
        "Your email is verified. Your account is pending admin approval."
    });
  } catch (error) {
    return reportError(res, "Freelancer email verification failed", error);
  }
}

async function login(req, res) {
  try {
    const body = req.body || {};
    const email = normalizeEmail(body.email);

    if (!isValidEmail(email) || typeof body.password !== "string" || !body.password) {
      return res.status(400).json({
        success: false,
        message: "Enter your email and password."
      });
    }

    const freelancer = await Freelancer.findOne({ email }).select("+passwordHash");
    const passwordMatches =
      freelancer && (await bcrypt.compare(body.password, freelancer.passwordHash));

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    if (!freelancer.emailVerified) {
      return res.status(403).json({
        success: false,
        message: "Verify your email before signing in."
      });
    }

    if (freelancer.isBlocked) {
      return res.status(403).json({
        success: false,
        message: "Your account access is suspended. Please contact support."
      });
    }

    if (freelancer.approvalStatus !== "approved") {
      return res.status(403).json({
        success: false,
        message:
          freelancer.approvalStatus === "rejected"
            ? "Your account was not approved. Please contact support."
            : "Your account is awaiting admin approval."
      });
    }

    res.cookie(
      "freelancehub_freelancer_session",
      createFreelancerToken(freelancer._id, freelancer.authVersion),
      freelancerCookieOptions()
    );

    return res.status(200).json({
      success: true,
      message: "Signed in successfully.",
      freelancer: toPublicFreelancer(freelancer)
    });
  } catch (error) {
    return reportError(res, "Freelancer login failed", error);
  }
}

async function logout(_req, res) {
  const { maxAge: _maxAge, ...options } = freelancerCookieOptions();
  res.clearCookie("freelancehub_freelancer_session", options);

  return res.status(200).json({
    success: true,
    message: "Signed out successfully."
  });
}

function currentFreelancer(req, res) {
  return res.status(200).json({
    success: true,
    freelancer: req.freelancer
  });
}

async function getProfile(req, res) {
  try {
    const freelancer = await Freelancer.findById(req.freelancer.id).select("-passwordHash");
    if (!freelancer) {
      return res.status(404).json({
        success: false,
        message: "Freelancer account was not found."
      });
    }
    return res.status(200).json({
      success: true,
      profile: serializeFreelancerProfile(freelancer)
    });
  } catch (error) {
    return reportError(res, "Freelancer profile could not be loaded", error);
  }
}

function getPaymentQrContentType(buffer) {
  const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(pngSignature)) {
    let offset = 8;
    let hasHeader = false;
    let hasImageData = false;
    while (offset + 12 <= buffer.length) {
      const length = buffer.readUInt32BE(offset);
      const type = buffer.toString("ascii", offset + 4, offset + 8);
      const chunkEnd = offset + length + 12;
      if (chunkEnd > buffer.length) return "";
      if (!hasHeader) {
        if (type !== "IHDR" || length !== 13) return "";
        const width = buffer.readUInt32BE(offset + 8);
        const height = buffer.readUInt32BE(offset + 12);
        if (!width || !height || width > 10000 || height > 10000 || width * height > 40000000) {
          return "";
        }
        hasHeader = true;
      } else if (type === "IHDR") {
        return "";
      }
      if (type === "IDAT") hasImageData = true;
      if (type === "IEND") {
        return length === 0 && hasImageData && chunkEnd === buffer.length
          ? "image/png"
          : "";
      }
      offset = chunkEnd;
    }
    return "";
  }

  if (
    buffer.length >= 4 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[buffer.length - 2] === 0xff &&
    buffer[buffer.length - 1] === 0xd9
  ) {
    let offset = 2;
    let hasFrame = false;
    while (offset < buffer.length - 2) {
      if (buffer[offset] !== 0xff) return "";
      while (buffer[offset] === 0xff) offset += 1;
      const marker = buffer[offset];
      offset += 1;
      if (marker === 0xd9) break;
      if (marker === 0x00) return "";
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        continue;
      }
      if (offset + 2 > buffer.length) return "";
      const segmentLength = buffer.readUInt16BE(offset);
      if (segmentLength < 2 || offset + segmentLength > buffer.length) return "";
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        if (segmentLength < 8) return "";
        const height = buffer.readUInt16BE(offset + 3);
        const width = buffer.readUInt16BE(offset + 5);
        if (!width || !height || width * height > 40000000) return "";
        hasFrame = true;
      }
      if (marker === 0xda) {
        return hasFrame ? "image/jpeg" : "";
      }
      offset += segmentLength;
    }
  }
  return "";
}

async function updatePaymentQr(req, res) {
  const image = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  if (!image.length || image.length > 5 * 1024 * 1024) {
    return res.status(400).json({
      success: false,
      message: "Choose a PNG or JPEG image no larger than 5 MB."
    });
  }
  const contentType = getPaymentQrContentType(image);
  const declaredContentType =
    typeof req.get === "function"
      ? String(req.get("content-type") || "").split(";")[0].trim().toLowerCase()
      : "";
  if (!contentType || contentType !== declaredContentType) {
    return res.status(400).json({
      success: false,
      message: "The uploaded file is not a valid PNG or JPEG image."
    });
  }
  try {
    const freelancer = await Freelancer.findByIdAndUpdate(
      req.freelancer.id,
      {
        $set: {
          paymentQrImage: image,
          paymentQrContentType: contentType,
          paymentQrUploadedAt: new Date()
        }
      },
      { returnDocument: "after", runValidators: true }
    ).select("paymentQrImage");
    if (!freelancer) {
      return res.status(404).json({
        success: false,
        message: "Freelancer account was not found."
      });
    }
    return res.status(200).json({
      success: true,
      hasPaymentQr: Boolean(freelancer.paymentQrImage),
      message: "Your payment QR image has been saved."
    });
  } catch (error) {
    return reportError(res, "Freelancer payment QR could not be saved", error);
  }
}

async function deletePaymentQr(req, res) {
  try {
    const freelancer = await Freelancer.findByIdAndUpdate(
      req.freelancer.id,
      {
        $set: {
          paymentQrImage: null,
          paymentQrContentType: "",
          paymentQrUploadedAt: null
        }
      },
      { returnDocument: "after", runValidators: true }
    );
    if (!freelancer) {
      return res.status(404).json({
        success: false,
        message: "Freelancer account was not found."
      });
    }
    return res.status(200).json({
      success: true,
      hasPaymentQr: false,
      message: "Your payment QR image has been removed."
    });
  } catch (error) {
    return reportError(res, "Freelancer payment QR could not be removed", error);
  }
}

async function getPaymentQr(req, res) {
  try {
    const freelancer = await Freelancer.findById(req.freelancer.id)
      .select("+paymentQrImage +paymentQrContentType paymentQrUploadedAt");
    if (!freelancer?.paymentQrImage || !freelancer.paymentQrContentType) {
      return res.status(404).json({ success: false, message: "No payment QR image has been uploaded." });
    }
    res.set("Content-Type", freelancer.paymentQrContentType);
    res.set("Cache-Control", "private, no-store");
    if (freelancer.paymentQrUploadedAt) {
      res.set("X-Uploaded-At", freelancer.paymentQrUploadedAt.toISOString());
    }
    return res.status(200).send(Buffer.from(freelancer.paymentQrImage));
  } catch (error) {
    return reportError(res, "Freelancer payment QR could not be loaded", error);
  }
}

async function uploadProfileImage(req, res) {
  const image = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  if (!image.length || image.length > 5 * 1024 * 1024) {
    return res.status(400).json({ success: false, message: "Choose a PNG or JPEG image no larger than 5 MB." });
  }
  const contentType = getPaymentQrContentType(image);
  const declared = String(req.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!contentType || contentType !== declared) {
    return res.status(400).json({ success: false, message: "The uploaded file is not a valid PNG or JPEG image." });
  }
  try {
    const freelancer = await Freelancer.findByIdAndUpdate(req.freelancer.id, {
      $set: { profileImage: image, profileImageContentType: contentType, profileImageUpdatedAt: new Date() }
    }, { new: true, runValidators: true }).select("profileImageUpdatedAt");
    if (!freelancer) return res.status(404).json({ success: false, message: "Freelancer account was not found." });
    return res.status(200).json({ success: true, profileImageUpdatedAt: freelancer.profileImageUpdatedAt });
  } catch (error) {
    return reportError(res, "Freelancer profile image could not be saved", error);
  }
}

async function getProfileImage(req, res) {
  try {
    const freelancer = await Freelancer.findById(req.freelancer.id).select("+profileImage +profileImageContentType");
    if (!freelancer?.profileImage || !freelancer.profileImageContentType) {
      return res.status(404).json({ success: false, message: "No profile image has been uploaded." });
    }
    res.set("Content-Type", freelancer.profileImageContentType);
    res.set("Cache-Control", "private, no-store");
    return res.status(200).send(Buffer.from(freelancer.profileImage));
  } catch (error) {
    return reportError(res, "Freelancer profile image could not be loaded", error);
  }
}

async function deleteProfileImage(req, res) {
  try {
    const freelancer = await Freelancer.findByIdAndUpdate(req.freelancer.id, {
      $set: { profileImage: null, profileImageContentType: "", profileImageUpdatedAt: null }
    }, { new: true, runValidators: true });
    if (!freelancer) return res.status(404).json({ success: false, message: "Freelancer account was not found." });
    return res.status(200).json({ success: true });
  } catch (error) {
    return reportError(res, "Freelancer profile image could not be removed", error);
  }
}

async function updateProfile(req, res) {
  const body = req.body || {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const skills = typeof body.skills === "string" ? body.skills.trim() : "";
  const professionalTitle =
    typeof body.professionalTitle === "string" ? body.professionalTitle.trim() : "";
  const professionalSummary =
    typeof body.professionalSummary === "string" ? body.professionalSummary.trim() : "";
  const phone = normalizePhone(body.phone);
  const location = typeof body.location === "string" ? body.location.trim() : null;
  const experienceYears = Number(body.experienceYears);
  const hourlyRate =
    body.hourlyRate === "" || body.hourlyRate === null || body.hourlyRate === undefined
      ? null
      : Number(body.hourlyRate);
  const portfolioUrl = normalizePortfolioUrl(body.portfolioUrl);
  const githubUrl = normalizeProfileUrl(body.githubUrl, ["github.com"]);
  const linkedinUrl = normalizeProfileUrl(body.linkedinUrl, [
    "linkedin.com",
    "www.linkedin.com"
  ]);
  const certifications = normalizeProfileList(body.certifications || [], "certification");
  const workSamples = normalizeProfileList(body.workSamples || [], "sample");
  const availability = body.availability;
  const preferences = body.notificationPreferences || {};

  if (name.length < 2 || name.length > 100) {
    return res.status(400).json({
      success: false,
      message: "Name must be between 2 and 100 characters."
    });
  }
  if (skills.length < 2 || skills.length > 500) {
    return res.status(400).json({
      success: false,
      message: "Add between 2 and 500 characters of skills."
    });
  }
  if (professionalTitle.length > 120 || professionalSummary.length > 2500) {
    return res.status(400).json({
      success: false,
      message: "Professional title or introduction exceeds its character limit."
    });
  }
  if (!/^(?:\+?[1-9]\d{6,14})?$/.test(phone)) {
    return res.status(400).json({
      success: false,
      message: "Enter a phone number with 7 to 15 digits, or leave it blank."
    });
  }
  if (location !== null && location.length > 120) {
    return res.status(400).json({ success: false, message: "Location must be 120 characters or fewer." });
  }
  if (!Number.isInteger(experienceYears) || experienceYears < 0 || experienceYears > 60) {
    return res.status(400).json({
      success: false,
      message: "Experience must be a whole number between 0 and 60."
    });
  }
  if (
    hourlyRate !== null &&
    (!Number.isFinite(hourlyRate) || hourlyRate < 0 || hourlyRate > 10000000)
  ) {
    return res.status(400).json({
      success: false,
      message: "Enter a valid hourly rate in rupees."
    });
  }
  if (
    portfolioUrl === null ||
    githubUrl === null ||
    linkedinUrl === null ||
    certifications === null ||
    workSamples === null
  ) {
    return res.status(400).json({
      success: false,
      message: "Check profile links, certifications, and work samples."
    });
  }
  if (!["available", "limited", "unavailable"].includes(availability)) {
    return res.status(400).json({
      success: false,
      message: "Choose a valid availability status."
    });
  }
  const supportedPreferences = [
    "projectUpdates", "messages", "emailNotifications", "projectRecommendations",
    "applicationUpdates", "taskUpdates", "paymentNotifications"
  ];
  if (!preferences || typeof preferences !== "object" || Array.isArray(preferences) ||
      Object.entries(preferences).some(([key, value]) =>
        supportedPreferences.includes(key) && typeof value !== "boolean")) {
    return res.status(400).json({
      success: false,
      message: "Choose valid notification preferences."
    });
  }

  try {
    const freelancer = await Freelancer.findById(req.freelancer.id);
    if (!freelancer) {
      return res.status(404).json({
        success: false,
        message: "Freelancer account was not found."
      });
    }
    Object.assign(freelancer, {
      name,
      phone,
      location: location === null ? freelancer.location || "" : location,
      skills,
      professionalTitle,
      professionalSummary,
      experienceYears,
      portfolioUrl,
      githubUrl,
      linkedinUrl,
      certifications,
      workSamples,
      hourlyRate,
      availability,
      notificationPreferences: {
        ...freelancer.notificationPreferences,
        ...preferences
      }
    });
    await freelancer.save();
    return res.status(200).json({
      success: true,
      profile: serializeFreelancerProfile(freelancer),
      message: "Your professional profile has been updated."
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "One or more profile fields are invalid."
      });
    }
    return reportError(res, "Freelancer profile could not be updated", error);
  }
}

async function changeFreelancerPassword(req, res) {
  const { currentPassword, newPassword } = req.body || {};
  const passwordError = validatePassword(newPassword);
  if (passwordError) {
    return res.status(400).json({ success: false, message: passwordError });
  }
  if (typeof currentPassword !== "string" || !currentPassword) {
    return res.status(400).json({ success: false, message: "Enter your current password." });
  }
  try {
    const freelancer = await Freelancer.findById(req.freelancer.id).select("+passwordHash");
    if (!freelancer || !(await bcrypt.compare(currentPassword, freelancer.passwordHash))) {
      return res.status(400).json({ success: false, message: "Current password is incorrect." });
    }
    if (await bcrypt.compare(newPassword, freelancer.passwordHash)) {
      return res.status(400).json({ success: false, message: "Choose a new password you have not used here." });
    }
    freelancer.passwordHash = await bcrypt.hash(newPassword, 12);
    freelancer.authVersion += 1;
    await freelancer.save();
    const { maxAge: _maxAge, ...options } = freelancerCookieOptions();
    res.clearCookie("freelancehub_freelancer_session", options);
    return res.status(200).json({ success: true, message: "Your password was updated. Sign in again to continue." });
  } catch (error) {
    return reportError(res, "Freelancer password could not be updated", error);
  }
}

async function updateFreelancerNotificationPreferences(req, res) {
  const supplied = req.body?.notificationPreferences;
  const allowed = [
    "projectUpdates", "messages", "emailNotifications", "projectRecommendations",
    "applicationUpdates", "taskUpdates", "paymentNotifications"
  ];
  if (!supplied || typeof supplied !== "object" || Array.isArray(supplied) ||
      Object.keys(supplied).some((key) => !allowed.includes(key)) ||
      Object.values(supplied).some((value) => typeof value !== "boolean")) {
    return res.status(400).json({ success: false, message: "Choose valid notification preferences." });
  }
  try {
    const freelancer = await Freelancer.findById(req.freelancer.id);
    if (!freelancer) return res.status(404).json({ success: false, message: "Freelancer account was not found." });
    freelancer.notificationPreferences = {
      ...(freelancer.notificationPreferences || {}),
      ...supplied
    };
    await freelancer.save();
    return res.status(200).json({
      success: true,
      notificationPreferences: freelancer.notificationPreferences,
      message: "Notification preferences were saved."
    });
  } catch (error) {
    return reportError(res, "Freelancer notification preferences could not be updated", error);
  }
}

module.exports = {
  startRegistration,
  resendEmailCode,
  verifyEmailCode,
  login,
  logout,
  currentFreelancer,
  forgotPassword,
  resetPassword,
  getProfile,
  updateProfile,
  getPaymentQr,
  updatePaymentQr,
  deletePaymentQr,
  uploadProfileImage,
  getProfileImage,
  deleteProfileImage,
  changeFreelancerPassword,
  updateFreelancerNotificationPreferences
};
