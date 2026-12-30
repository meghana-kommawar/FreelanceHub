const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");
const Freelancer = require("../models/Freelancer");
const { createPasswordResetHandlers } = require("../controllers/passwordResetController");
const { hashOtp, verifyOtp } = require("../utils/clientAuthUtils");
const requireAdmin = require("../middleware/requireAdmin");

function createResponse() {
  return {
    statusCode: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    }
  };
}

test("freelancer and admin models store reset OTP state", () => {
  for (const Model of [Freelancer, Admin]) {
    assert.equal(Model.schema.path("passwordResetOtpHash").defaultValue, null);
    assert.equal(Model.schema.path("passwordResetOtpExpiresAt").defaultValue, null);
    assert.equal(Model.schema.path("passwordResetOtpAttempts").defaultValue, 0);
    assert.equal(Model.schema.path("passwordResetOtpSentAt").defaultValue, null);
    assert.equal(Model.schema.path("authVersion").defaultValue, 0);
  }
});

test("password reset returns the same success response for an unknown account", async () => {
  const handlers = createPasswordResetHandlers({
    Model: { findOne: async () => null },
    passwordField: "passwordHash",
    emailDeliveryConfigured: () => true
  });
  const response = createResponse();

  await handlers.forgotPassword(
    { body: { email: "missing@example.com" } },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.success, true);
  assert.match(response.body.message, /if an account exists/i);
});

test("password reset sends each requested user's OTP to that user's stored email", async (context) => {
  const previousOtpSecret = process.env.OTP_SECRET;
  process.env.OTP_SECRET = "test-otp-secret-with-at-least-32-bytes";
  context.after(() => {
    if (previousOtpSecret === undefined) delete process.env.OTP_SECRET;
    else process.env.OTP_SECRET = previousOtpSecret;
  });

  const accounts = new Map([
    ["first.user@gmail.com", {
      _id: "first-user",
      email: "first.user@gmail.com",
      emailVerified: true,
      passwordResetOtpSentAt: null
    }],
    ["second.user@outlook.com", {
      _id: "second-user",
      email: "second.user@outlook.com",
      emailVerified: true,
      passwordResetOtpSentAt: null
    }]
  ]);
  const delivered = [];
  const handlers = createPasswordResetHandlers({
    Model: {
      findOne: async ({ email }) => accounts.get(email) || null,
      findOneAndUpdate: async ({ _id }, update) => {
        const account = [...accounts.values()].find((item) => item._id === _id);
        Object.assign(account, update.$set);
        return { email: account.email };
      }
    },
    passwordField: "passwordHash",
    emailDeliveryConfigured: () => true,
    sendResetCode: async (recipient, code) => {
      delivered.push({ recipient, code });
    }
  });

  for (const email of accounts.keys()) {
    const response = createResponse();
    await handlers.forgotPassword({ body: { email } }, response);
    assert.equal(response.statusCode, 200);
  }

  assert.deepEqual(
    delivered.map(({ recipient }) => recipient),
    [...accounts.keys()]
  );
  const firstHash = accounts.get("first.user@gmail.com").passwordResetOtpHash;
  const secondHash = accounts.get("second.user@outlook.com").passwordResetOtpHash;
  assert.equal(verifyOtp(delivered[0].code, firstHash), true);
  assert.equal(verifyOtp(delivered[1].code, secondHash), true);
  assert.equal(verifyOtp(delivered[0].code, secondHash), false);
  assert.equal(verifyOtp(delivered[1].code, firstHash), false);
});

test("resetting a password hashes it, clears the OTP, and invalidates sessions", async (context) => {
  const previousOtpSecret = process.env.OTP_SECRET;
  const previousJwtSecret = process.env.JWT_SECRET;
  process.env.OTP_SECRET = "test-otp-secret-with-at-least-32-bytes";
  process.env.JWT_SECRET = "test-jwt-secret-with-at-least-32-bytes";
  context.after(() => {
    if (previousOtpSecret === undefined) delete process.env.OTP_SECRET;
    else process.env.OTP_SECRET = previousOtpSecret;
    if (previousJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousJwtSecret;
  });

  const account = {
    _id: "admin-id",
    passwordResetOtpHash: hashOtp("123456"),
    passwordResetOtpExpiresAt: new Date(Date.now() + 60_000),
    passwordResetOtpAttempts: 0
  };
  let capturedUpdate;
  let sessionCleared = false;
  const handlers = createPasswordResetHandlers({
    Model: {
      findOne: () => ({ select: async () => account }),
      updateOne: async (_filter, update) => {
        capturedUpdate = update;
        return { matchedCount: 1 };
      }
    },
    passwordField: "password",
    clearSession: () => {
      sessionCleared = true;
    }
  });
  const response = createResponse();

  await handlers.resetPassword(
    {
      body: {
        email: "admin@example.com",
        code: "123456",
        password: "new-safe-password"
      }
    },
    response
  );

  assert.equal(response.statusCode, 200);
  assert.equal(await bcrypt.compare("new-safe-password", capturedUpdate.$set.password), true);
  assert.equal(capturedUpdate.$set.passwordResetOtpHash, null);
  assert.equal(capturedUpdate.$inc.authVersion, 1);
  assert.equal(sessionCleared, true);
});

test("admin middleware rejects tokens invalidated by a password reset", async (context) => {
  const previousJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-jwt-secret-with-at-least-32-bytes";
  context.after(() => {
    if (previousJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousJwtSecret;
  });

  const originalFindById = Admin.findById;
  Admin.findById = () => ({
    select: async () => ({
      _id: "admin-id",
      role: "admin",
      isActive: true,
      authVersion: 1
    })
  });

  const token = jwt.sign(
    { role: "admin", authVersion: 0 },
    process.env.JWT_SECRET,
    { subject: "admin-id", issuer: "freelancehub", algorithm: "HS256" }
  );
  const response = createResponse();
  let nextCalled = false;
  try {
    await requireAdmin(
      { headers: { authorization: `Bearer ${token}` } },
      response,
      () => {
        nextCalled = true;
      }
    );
  } finally {
    Admin.findById = originalFindById;
  }

  assert.equal(response.statusCode, 403);
  assert.equal(nextCalled, false);
});
