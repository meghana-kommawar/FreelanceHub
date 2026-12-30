
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const Client = require("../models/Client");
const Freelancer = require("../models/Freelancer");
const PendingClientRegistration = require("../models/PendingClientRegistration");
const PendingFreelancerRegistration = require("../models/PendingFreelancerRegistration");

const {
  clientCookieOptions,
  createClientToken,
  generateOtp,
  hashOtp,
  isValidEmail,
  logEmailDiagnostic,
  logSafeError,
  normalizeEmail,
  normalizePhone,
  normalizeProfileUrl,
  OTP_PATTERN,
  toPublicClient,
  validatePassword,
  verifyOtp
} = require("../utils/clientAuthUtils");

const {
  isEmailDeliveryConfigured,
  sendEmailOtp,
  sendPasswordResetOtp
} = require("../services/emailService");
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

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function reportError(res, context, error) {
  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "An account already uses that email or phone number."
    });
  }

  if (error.status) {
    return res.status(error.status).json({
      success: false,
      message: error.message
    });
  }

  logSafeError(context, error);

  return res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again."
  });
}

function isResendCooldownActive(sentAt, now = new Date()) {
  return Boolean(
    sentAt &&
    new Date(sentAt).getTime() > now.getTime() - OTP_RESEND_COOLDOWN_MS
  );
}

function getEmailDomainSearch(email) {
  const atIndex = email.lastIndexOf("@");
  const localPart = email.slice(0, atIndex);
  const escapedLocalPart = localPart.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  return {
    email: {
      $regex: new RegExp(`^${escapedLocalPart}@[^@]+$`),
      $ne: email
    }
  };
}

async function logClientResetAccountDiagnosis(email, client, now) {
  if (process.env.NODE_ENV !== "development") {
    return;
  }

  try {
    const [pendingClient, freelancer, pendingFreelancer] = await Promise.all([
      PendingClientRegistration.findOne({ email }).select(
        "email emailVerified emailOtpSentAt expiresAt"
      ),
      Freelancer.findOne({ email }).select(
        "email emailVerified passwordResetOtpSentAt"
      ),
      PendingFreelancerRegistration.findOne({ email }).select(
        "email emailVerified emailOtpSentAt expiresAt"
      )
    ]);

    let matchedRecord = client || pendingClient || freelancer || pendingFreelancer;
    let accountType = client
      ? "client"
      : pendingClient
        ? "pending-client-registration"
        : freelancer
          ? "freelancer"
          : pendingFreelancer
            ? "pending-freelancer-registration"
            : "none";
    let accountStatus = client
      ? client.emailVerified
        ? "verified-client-account"
        : "client-account-unverified"
      : pendingClient
        ? pendingClient.expiresAt > now
          ? "pending-client-registration"
          : "expired-client-registration"
        : freelancer
          ? "freelancer-account"
          : pendingFreelancer
            ? pendingFreelancer.expiresAt > now
              ? "pending-freelancer-registration"
              : "expired-freelancer-registration"
            : "account-not-found";

    if (!matchedRecord) {
      const domainSearch = getEmailDomainSearch(email);
      const [clientCandidates, pendingClientCandidates, freelancerCandidates, pendingFreelancerCandidates] =
        await Promise.all([
          Client.find(domainSearch).select("email emailVerified passwordResetOtpSentAt").limit(5),
          PendingClientRegistration.find(domainSearch).select("email emailVerified emailOtpSentAt expiresAt").limit(5),
          Freelancer.find(domainSearch).select("email emailVerified passwordResetOtpSentAt").limit(5),
          PendingFreelancerRegistration.find(domainSearch).select("email emailVerified emailOtpSentAt expiresAt").limit(5)
        ]);
      const candidates = [
        ...clientCandidates.map((record) => ({ record, type: "client" })),
        ...pendingClientCandidates.map((record) => ({
          record,
          type: "pending-client-registration"
        })),
        ...freelancerCandidates.map((record) => ({ record, type: "freelancer" })),
        ...pendingFreelancerCandidates.map((record) => ({
          record,
          type: "pending-freelancer-registration"
        }))
      ];
      const domainMismatch = candidates.find(({ record }) => (
        record.email.toLowerCase().endsWith("@email.com")
      )) || candidates[0];

      if (domainMismatch) {
        matchedRecord = domainMismatch.record;
        accountType = domainMismatch.type;
        accountStatus = "email-domain-mismatch";
      }
    }

    const isPending = accountType === "pending-client-registration" ||
      accountType === "pending-freelancer-registration";
    const sentAt = accountType === "client" || accountType === "freelancer"
      ? matchedRecord && matchedRecord.passwordResetOtpSentAt
      : matchedRecord && matchedRecord.emailOtpSentAt;

    logEmailDiagnostic("client password reset account diagnosis", {
      incomingEmail: email,
      storedEmail: matchedRecord && matchedRecord.email,
      matchingAccountFound: Boolean(client || pendingClient || freelancer || pendingFreelancer),
      clientAccountFound: Boolean(client),
      emailVerified: Boolean(matchedRecord && matchedRecord.emailVerified),
      resendCooldownActive: isResendCooldownActive(sentAt, now),
      registrationStillPending: Boolean(
        isPending && matchedRecord.expiresAt > now
      ),
      emailDomainMismatch: accountStatus === "email-domain-mismatch",
      accountStatus,
      accountType
    });
  } catch (error) {
    logSafeError("Client password reset account diagnosis failed", error);
    logEmailDiagnostic("client password reset account diagnosis", {
      incomingEmail: email,
      storedEmail: client && client.email,
      matchingAccountFound: Boolean(client),
      clientAccountFound: Boolean(client),
      emailVerified: Boolean(client && client.emailVerified),
      resendCooldownActive: isResendCooldownActive(
        client && client.passwordResetOtpSentAt,
        now
      ),
      accountStatus: client
        ? client.emailVerified
          ? "verified-client-account"
          : "client-account-unverified"
        : "diagnosis-incomplete",
      accountType: client ? "client" : "none"
    });
  }
}

async function deliverRegistrationEmailCode(registrationId) {
  const fields = EMAIL_OTP_FIELDS;
  const now = new Date();

  const code = generateOtp();
  const codeHash = hashOtp(code);

  const registration = await PendingClientRegistration.findOneAndUpdate(
    {
      _id: registrationId,
      expiresAt: { $gt: now },
      [fields.verified]: false,
      $or: [
        { [fields.sentAt]: null },
        {
          [fields.sentAt]: {
            $lte: new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS)
          }
        }
      ]
    },
    {
      $set: {
        [fields.hash]: codeHash,
        [fields.expiresAt]: new Date(now.getTime() + OTP_LIFETIME_MS),
        [fields.attempts]: 0,
        [fields.sentAt]: now,
        expiresAt: new Date(now.getTime() + REGISTRATION_LIFETIME_MS)
      }
    },
    { returnDocument: "after" }
  );

  if (!registration) {
    const current = await PendingClientRegistration.findById(
      registrationId
    ).select(`email ${fields.verified} ${fields.sentAt} expiresAt`);
    logEmailDiagnostic("client registration pending lookup", {
      storedEmail: current && current.email,
      matchingAccountFound: Boolean(current),
      emailVerified: Boolean(current && current[fields.verified]),
      resendCooldownActive: isResendCooldownActive(
        current && current[fields.sentAt],
        now
      )
    });

    if (!current || current.expiresAt <= now) {
      return "expired";
    }

    return current[fields.verified] ? "verified" : "waiting";
  }

  try {
    logEmailDiagnostic("client registration OTP delivery", {
      storedEmail: registration.email,
      matchingAccountFound: true,
      emailVerified: Boolean(registration[fields.verified]),
      resendCooldownActive: false
    });
    await sendEmailOtp(registration.email, code);

    return "sent";
  } catch (error) {
    await PendingClientRegistration.updateOne(
      { _id: registrationId, [fields.hash]: codeHash },
      { $set: { [fields.sentAt]: null } }
    );

    return "failed";
  }
}

async function createClientFromRegistration(registrationId, app) {
  const registration = await PendingClientRegistration.findById(
    registrationId
  );

  if (!registration || registration.expiresAt <= new Date()) {
    throw httpError(410, "Registration expired. Please start again.");
  }

  if (!registration.emailVerified) {
    return null;
  }

  const existingClient = await Client.findOne({
    $or: [
      { email: registration.email },
      { phone: registration.phone }
    ]
  }).select("_id");

  if (existingClient) {
    await PendingClientRegistration.deleteOne({
      _id: registration._id
    });

    throw httpError(
      409,
      "An account already uses that email or phone number."
    );
  }

  const client = await Client.create({
    name: registration.name,
    email: registration.email,
    phone: registration.phone,
    githubUrl: registration.githubUrl,
    linkedinUrl: registration.linkedinUrl,
    passwordHash: registration.passwordHash,
    emailVerified: true,
    approvalStatus: "approved"
  });
  await createAdminNotification(app, {
    title: "New client registration",
    detail: `${client.name} verified their email and joined FreelanceHub.`,
    type: "client_registration",
    href: "/admin/clients",
    metadata: { clientId: String(client._id) }
  });

  await PendingClientRegistration.deleteOne({
    _id: registration._id
  });

  logEmailDiagnostic("client registration completed", {
    storedEmail: client.email,
    matchingAccountFound: true,
    clientAccountFound: true,
    emailVerified: Boolean(client.emailVerified),
    registrationStillPending: false,
    accountStatus: "verified-client-account",
    accountType: "client"
  });

  return toPublicClient(client);
}

// CLIENT REGISTRATION
async function startRegistration(req, res) {
  try {
    const body = req.body || {};

    if (typeof body.name !== "string") {
      return res.status(400).json({
        success: false,
        message: "Enter your name."
      });
    }

    const name = String(body.name || "").trim();
    const email = normalizeEmail(body.email);
    const phone = normalizePhone(body.phone);

    const githubUrl = normalizeProfileUrl(body.githubUrl || "", ["github.com"]);
    const linkedinUrl = normalizeProfileUrl(body.linkedinUrl || "", [
      "linkedin.com",
      "www.linkedin.com"
    ]);

    const password = body.password;
    const passwordError = validatePassword(password);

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

    if (githubUrl === null) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid HTTPS GitHub profile URL."
      });
    }

    if (linkedinUrl === null) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid HTTPS LinkedIn profile URL."
      });
    }

    if (passwordError) {
      return res.status(400).json({
        success: false,
        message: passwordError
      });
    }

    if (
      typeof body.confirmPassword !== "string" ||
      body.confirmPassword !== password
    ) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match."
      });
    }

    const existingClient = await Client.findOne({
      $or: [{ email }, { phone }]
    }).select("_id email emailVerified");
    logEmailDiagnostic("client registration account lookup", {
      incomingEmail: email,
      storedEmail: existingClient && existingClient.email,
      matchingAccountFound: Boolean(existingClient),
      emailVerified: Boolean(existingClient && existingClient.emailVerified)
    });

    if (existingClient) {
      return res.status(409).json({
        success: false,
        message: "An account already uses that email or phone number."
      });
    }

    let registration = await PendingClientRegistration.findOne({
      $or: [{ email }, { phone }]
    });
    logEmailDiagnostic("client registration pending lookup", {
      incomingEmail: email,
      storedEmail: registration && registration.email,
      matchingAccountFound: Boolean(registration),
      emailVerified: Boolean(registration && registration.emailVerified),
      resendCooldownActive: isResendCooldownActive(
        registration && registration.emailOtpSentAt
      )
    });

    if (registration && registration.expiresAt <= new Date()) {
      await PendingClientRegistration.deleteOne({
        _id: registration._id
      });

      registration = null;
    }

    if (
      registration &&
      (registration.email !== email || registration.phone !== phone)
    ) {
      return res.status(409).json({
        success: false,
        message:
          "That email or phone number is already being used for a registration."
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    if (!registration) {
      registration = new PendingClientRegistration({
        name,
        email,
        phone,
        githubUrl,
        linkedinUrl,
        passwordHash,
        expiresAt: new Date(Date.now() + REGISTRATION_LIFETIME_MS)
      });
    } else {
      registration.name = name;
      registration.githubUrl = githubUrl;
      registration.linkedinUrl = linkedinUrl;
      registration.passwordHash = passwordHash;
    }

    await registration.save();

    if (registration.emailVerified) {
      const client = await createClientFromRegistration(
        registration._id,
        req.app
      );

      return res.status(201).json({
        success: true,
        registrationComplete: Boolean(client),
        registrationId: String(registration._id),
        emailVerified: true,
        client,
        message: "Your account is ready. Sign in to continue."
      });
    }

    const deliveryStatus = await deliverRegistrationEmailCode(
      registration._id
    );

    const registrationId = String(registration._id);

    const failed = deliveryStatus === "failed";
    const expired = deliveryStatus === "expired";

    return res.status(expired ? 410 : failed ? 503 : 201).json({
      success: !failed && !expired,
      registrationId,
      emailVerified: registration.emailVerified,
      delivery: { email: deliveryStatus },
      message: expired
        ? "Registration expired. Please start again."
        : failed
          ? "The email verification code could not be delivered. Please check the email settings and retry."
          : "Email verification code sent."
    });
  } catch (error) {
    return reportError(res, "Client registration failed", error);
  }
}

// RESEND EMAIL OTP
async function resendEmailCode(req, res) {
  try {
    const { registrationId } = req.body || {};

    if (!mongoose.isValidObjectId(registrationId)) {
      return res.status(400).json({
        success: false,
        message: "Registration session is invalid. Please start again."
      });
    }

    const registration = await PendingClientRegistration.findById(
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
        message:
          "The verification code could not be delivered. Check the email settings and retry."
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
    return reportError(res, "Client OTP resend failed", error);
  }
}

// VERIFY EMAIL OTP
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

    const registration = await PendingClientRegistration.findById(
      registrationId
    );

    if (!registration || registration.expiresAt <= new Date()) {
      return res.status(410).json({
        success: false,
        message: "Registration expired. Please start again."
      });
    }

    const fields = EMAIL_OTP_FIELDS;

    if (registration[fields.verified]) {
      const client = await createClientFromRegistration(registrationId, req.app);

      return res.status(200).json({
        success: true,
        emailVerified: registration.emailVerified,
        completed: Boolean(client),
        client,
        message: "Your account is ready. Sign in to continue."
      });
    }

    if (
      !registration[fields.hash] ||
      !registration[fields.expiresAt] ||
      registration[fields.expiresAt] <= new Date()
    ) {
      return res.status(400).json({
        success: false,
        message: "That code is invalid or expired. Request a new code."
      });
    }

    if (registration[fields.attempts] >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: "Too many incorrect codes. Request a new code."
      });
    }

    if (!verifyOtp(code, registration[fields.hash])) {
      const update = await PendingClientRegistration.updateOne(
        {
          _id: registration._id,
          [fields.hash]: registration[fields.hash],
          [fields.verified]: false,
          [fields.attempts]: { $lt: MAX_OTP_ATTEMPTS }
        },
        { $inc: { [fields.attempts]: 1 } }
      );

      const attempts = registration[fields.attempts] + 1;

      const rateLimited =
        update.matchedCount === 0 ||
        attempts >= MAX_OTP_ATTEMPTS;

      return res.status(rateLimited ? 429 : 400).json({
        success: false,
        message: rateLimited
          ? "Too many incorrect codes. Request a new code."
          : "That verification code is incorrect."
      });
    }

    const verifiedRegistration =
      await PendingClientRegistration.findOneAndUpdate(
        {
          _id: registration._id,
          [fields.hash]: registration[fields.hash],
          [fields.expiresAt]: { $gt: new Date() },
          [fields.attempts]: { $lt: MAX_OTP_ATTEMPTS },
          [fields.verified]: false
        },
        {
          $set: {
            [fields.verified]: true,
            [fields.hash]: null,
            [fields.expiresAt]: null,
            [fields.attempts]: 0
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

    const client = await createClientFromRegistration(
      registrationId,
      req.app
    );

    return res.status(200).json({
      success: true,
      emailVerified: verifiedRegistration.emailVerified,
      completed: Boolean(client),
      client,
      message: "Your account is ready. Sign in to continue."
    });
  } catch (error) {
    return reportError(res, "Client OTP verification failed", error);
  }
}

// CLIENT LOGIN
async function login(req, res) {
  try {
    const body = req.body || {};

    const email = normalizeEmail(body.email);
    const password = body.password;

    if (
      !isValidEmail(email) ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter your email and password."
      });
    }

    const client = await Client.findOne({ email }).select(
      "+passwordHash"
    );

    const passwordMatches =
      client && (await bcrypt.compare(password, client.passwordHash));

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    if (!client.emailVerified) {
      return res.status(403).json({
        success: false,
        message: "Verify your email before signing in."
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

    res.cookie(
      "freelancehub_client_session",
      createClientToken(client._id, client.authVersion),
      clientCookieOptions()
    );

    return res.status(200).json({
      success: true,
      message: "Signed in successfully.",
      client: toPublicClient(client)
    });
  } catch (error) {
    return reportError(res, "Client login failed", error);
  }
}

// CLIENT LOGOUT
async function logout(_req, res) {
  const { maxAge: _maxAge, ...options } = clientCookieOptions();

  res.clearCookie("freelancehub_client_session", options);

  return res.status(200).json({
    success: true,
    message: "Signed out successfully."
  });
}

// GET CURRENT CLIENT
function currentClient(req, res) {
  return res.status(200).json({
    success: true,
    client: req.client
  });
}

async function changeClientPassword(req, res) {
  const { currentPassword, newPassword } = req.body || {};
  const passwordError = validatePassword(newPassword);
  if (typeof currentPassword !== "string" || passwordError) {
    return res.status(400).json({
      success: false,
      message: typeof currentPassword !== "string"
        ? "Enter your current password."
        : passwordError
    });
  }
  try {
    const client = await Client.findById(req.client.id).select("+passwordHash");
    if (!client || !(await bcrypt.compare(currentPassword, client.passwordHash))) {
      return res.status(401).json({
        success: false,
        message: "Your current password is incorrect."
      });
    }
    if (await bcrypt.compare(newPassword, client.passwordHash)) {
      return res.status(400).json({
        success: false,
        message: "Choose a password different from your current password."
      });
    }
    client.passwordHash = await bcrypt.hash(newPassword, 12);
    client.authVersion = (client.authVersion || 0) + 1;
    await client.save();
    res.cookie(
      "freelancehub_client_session",
      createClientToken(client._id, client.authVersion),
      clientCookieOptions()
    );
    return res.status(200).json({
      success: true,
      client: toPublicClient(client),
      message: "Password updated successfully."
    });
  } catch (error) {
    return reportError(res, "client password change", error);
  }
}

async function updateClientNotificationPreferences(req, res) {
  const preferences = req.body?.notificationPreferences;
  const allowed = [
    "email", "projects", "messages", "payments",
    "applications", "milestones", "complaints"
  ];
  if (
    !preferences ||
    typeof preferences !== "object" ||
    Array.isArray(preferences) ||
    Object.keys(preferences).some((key) => !allowed.includes(key)) ||
    Object.values(preferences).some((value) => typeof value !== "boolean")
  ) {
    return res.status(400).json({
      success: false,
      message: "Choose valid notification preferences."
    });
  }
  try {
    const updates = Object.fromEntries(
      Object.entries(preferences).map(([key, value]) => [`notificationPreferences.${key}`, value])
    );
    const client = await Client.findByIdAndUpdate(
      req.client.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select("_id name email phone githubUrl linkedinUrl location companyName companyDescription websiteUrl avatarUrl notificationPreferences emailVerified");
    if (!client) {
      return res.status(404).json({ success: false, message: "Client account was not found." });
    }
    return res.status(200).json({
      success: true,
      client: toPublicClient(client),
      message: "Notification preferences saved."
    });
  } catch (error) {
    return reportError(res, "client notification preferences update", error);
  }
}

// FORGOT PASSWORD
async function forgotPassword(req, res) {
  try {
    const email = normalizeEmail((req.body || {}).email);
    logEmailDiagnostic("client password reset request", {
      incomingEmail: email
    });

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address."
      });
    }

    if (!isEmailDeliveryConfigured()) {
      return res.status(503).json({
        success: false,
        message: "Password reset email is temporarily unavailable."
      });
    }

    const client = await Client.findOne({ email });
    const now = new Date();
    await logClientResetAccountDiagnosis(email, client, now);

    if (!client || !client.emailVerified) {
      return res.status(200).json({
        success: true,
        message:
          "If an account exists for that email, a reset code has been sent."
      });
    }

    const code = generateOtp();
    const codeHash = hashOtp(code);

    const resetRequest = await Client.findOneAndUpdate(
      {
        _id: client._id,
        $or: [
          { passwordResetOtpSentAt: null },
          {
            passwordResetOtpSentAt: {
              $lte: new Date(now.getTime() - OTP_RESEND_COOLDOWN_MS)
            }
          }
        ]
      },
      {
        $set: {
          passwordResetOtpHash: codeHash,
          passwordResetOtpExpiresAt: new Date(
            now.getTime() + OTP_LIFETIME_MS
          ),
          passwordResetOtpAttempts: 0,
          passwordResetOtpSentAt: now
        }
      },
      { returnDocument: "after", projection: "email" }
    );

    if (!resetRequest) {
      logEmailDiagnostic("client password reset cooldown", {
        incomingEmail: email,
        storedEmail: client.email,
        matchingAccountFound: true,
        emailVerified: Boolean(client.emailVerified),
        resendCooldownActive: true
      });
      return res.status(200).json({
        success: true,
        message:
          "If an account exists for that email, a reset code has been sent."
      });
    }

    try {
      logEmailDiagnostic("client password reset OTP delivery", {
        incomingEmail: email,
        storedEmail: resetRequest.email,
        matchingAccountFound: true,
        emailVerified: Boolean(client.emailVerified),
        resendCooldownActive: false
      });
      await sendPasswordResetOtp(resetRequest.email, code);
    } catch (error) {
      await Client.updateOne(
        { _id: client._id, passwordResetOtpHash: codeHash },
        { $set: { passwordResetOtpSentAt: null } }
      );

      return res.status(503).json({
        success: false,
        message:
          "Password reset email could not be delivered. Please try again later."
      });
    }

    return res.status(200).json({
      success: true,
      message:
        "If an account exists for that email, a reset code has been sent."
    });
  } catch (error) {
    return reportError(res, "Password reset request failed", error);
  }
}

// RESET PASSWORD
async function resetPassword(req, res) {
  try {
    const body = req.body || {};

    const email = normalizeEmail(body.email);
    const { code, password } = body;
    const passwordError = validatePassword(password);

    if (
      !isValidEmail(email) ||
      !OTP_PATTERN.test(String(code || ""))
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Enter a valid email address and 6-digit reset code."
      });
    }

    if (passwordError) {
      return res.status(400).json({
        success: false,
        message: passwordError
      });
    }

    const client = await Client.findOne({
      email,
      emailVerified: true
    });

    if (
      !client ||
      !client.passwordResetOtpHash ||
      !client.passwordResetOtpExpiresAt ||
      client.passwordResetOtpExpiresAt <= new Date() ||
      client.passwordResetOtpAttempts >= MAX_OTP_ATTEMPTS
    ) {
      return res.status(400).json({
        success: false,
        message: "That reset code is invalid or expired."
      });
    }

    if (!verifyOtp(code, client.passwordResetOtpHash)) {
      await Client.updateOne(
        {
          _id: client._id,
          passwordResetOtpHash: client.passwordResetOtpHash,
          passwordResetOtpAttempts: { $lt: MAX_OTP_ATTEMPTS },
          passwordResetOtpExpiresAt: { $gt: new Date() }
        },
        { $inc: { passwordResetOtpAttempts: 1 } }
      );

      return res.status(400).json({
        success: false,
        message: "That reset code is invalid or expired."
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const update = await Client.updateOne(
      {
        _id: client._id,
        passwordResetOtpHash: client.passwordResetOtpHash,
        passwordResetOtpExpiresAt: { $gt: new Date() },
        passwordResetOtpAttempts: { $lt: MAX_OTP_ATTEMPTS }
      },
      {
        $set: {
          passwordHash,
          passwordResetOtpHash: null,
          passwordResetOtpExpiresAt: null,
          passwordResetOtpAttempts: 0,
          passwordResetOtpSentAt: null
        },
        $inc: { authVersion: 1 }
      }
    );

    if (update.matchedCount === 0) {
      return res.status(400).json({
        success: false,
        message: "That reset code is invalid or expired."
      });
    }

    const { maxAge: _maxAge, ...options } = clientCookieOptions();

    res.clearCookie("freelancehub_client_session", options);

    return res.status(200).json({
      success: true,
      message: "Password reset successfully. You can now sign in."
    });
  } catch (error) {
    return reportError(res, "Password reset failed", error);
  }
}

// EXPORT CONTROLLERS
module.exports = {
  startRegistration,
  resendEmailCode,
  verifyEmailCode,
  login,
  logout,
  currentClient,
  changeClientPassword,
  updateClientNotificationPreferences,
  forgotPassword,
  resetPassword
};
