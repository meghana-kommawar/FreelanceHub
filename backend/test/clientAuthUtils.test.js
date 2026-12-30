const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const {
  normalizeEmail,
  maskEmail,
  logEmailDeliveryError,
  logEmailDiagnostic,
  normalizePhone,
  isValidEmail,
  normalizeProfileUrl,
  validatePassword,
  generateOtp,
  hashOtp,
  verifyOtp,
  getClientSessionCookie,
  createClientToken,
  clientCookieOptions,
  toPublicClient
} = require("../utils/clientAuthUtils");
const Client = require("../models/Client");
const PendingClientRegistration = require("../models/PendingClientRegistration");
const { startRegistration } = require("../controllers/clientAuthController");

test("normalizes client email and contact phone", () => {
  assert.equal(normalizeEmail("  CLIENT@Example.com "), "client@example.com");
  assert.equal(maskEmail("Client@Example.com"), "c***@example.com");
  assert.equal(normalizePhone("+1 (415) 555-2671"), "+14155552671");
  assert.equal(isValidEmail("client@example.com"), true);
});

test("development delivery diagnostics mask recipient details and secrets", (context) => {
  const previousEnvironment = process.env.NODE_ENV;
  const originalInfo = console.info;
  let loggedOutput = "";
  process.env.NODE_ENV = "development";
  console.info = (...values) => {
    loggedOutput += values.map((value) => (
      typeof value === "string" ? value : JSON.stringify(value)
    )).join(" ");
  };
  context.after(() => {
    console.info = originalInfo;
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
  });

  logEmailDeliveryError(
    "mock delivery failure",
    "person@gmail.com",
    Object.assign(new Error("550 for person@gmail.com: OTP 123456 password=secret-value"), {
      code: "EENVELOPE",
      responseCode: 550
    })
  );
  logEmailDiagnostic("account lookup", {
    incomingEmail: "person@gmail.com",
    storedEmail: null,
    matchingAccountFound: false,
    accountStatus: "account-not-found",
    accountType: "none"
  });

  assert.match(loggedOutput, /p\*\*\*@gmail\.com/);
  assert.match(loggedOutput, /550/);
  assert.match(loggedOutput, /account-not-found/);
  assert.doesNotMatch(loggedOutput, /person@gmail\.com/);
  assert.doesNotMatch(loggedOutput, /storedEmail/);
  assert.doesNotMatch(loggedOutput, /123456|secret-value/);
});

test("normalizes optional GitHub and LinkedIn profile URLs", () => {
  assert.equal(
    normalizeProfileUrl(" https://github.com/example-user/ ", ["github.com"]),
    "https://github.com/example-user"
  );
  assert.equal(
    normalizeProfileUrl("https://www.linkedin.com/in/example-user", [
      "linkedin.com",
      "www.linkedin.com"
    ]),
    "https://www.linkedin.com/in/example-user"
  );
  assert.equal(normalizeProfileUrl("", ["github.com"]), "");
  assert.equal(
    normalizeProfileUrl("https://github.com.attacker.test/user", ["github.com"]),
    null
  );
  assert.equal(
    normalizeProfileUrl("http://github.com/example-user", ["github.com"]),
    null
  );
});

test("client accounts do not require social links or admin approval", () => {
  for (const model of [Client, PendingClientRegistration]) {
    assert.equal(model.schema.path("email").options.unique, true);
    assert.equal(model.schema.path("phone").options.unique, true);
    assert.notEqual(model.schema.path("githubUrl").isRequired, true);
    assert.notEqual(model.schema.path("linkedinUrl").isRequired, true);
  }

  assert.equal(Client.schema.path("approvalStatus").defaultValue, "approved");
  assert.deepEqual(Client.schema.path("approvalStatus").enumValues, [
    "pending",
    "approved",
    "rejected"
  ]);
  assert.equal(Client.schema.path("phoneVerified"), undefined);
  assert.equal(PendingClientRegistration.schema.path("phoneVerified"), undefined);
  assert.equal(PendingClientRegistration.schema.path("phoneOtpHash"), undefined);
});

test("rejects invalid optional social URLs during client registration", async () => {
  for (const [field, message] of [
    ["githubUrl", "Enter a valid HTTPS GitHub profile URL."],
    ["linkedinUrl", "Enter a valid HTTPS LinkedIn profile URL."]
  ]) {
    const body = {
      name: "Test Client",
      email: "client@example.com",
      phone: "+14155552671",
      githubUrl: "https://github.com/test-client",
      linkedinUrl: "https://www.linkedin.com/in/test-client",
      password: "long-enough-password",
      confirmPassword: "long-enough-password"
    };
    body[field] = "http://invalid.test/profile";

    const response = {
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

    await startRegistration({ body }, response);

    assert.equal(response.statusCode, 400);
    assert.equal(response.body.message, message);
  }
});

test("rejects mismatched client password confirmation before persistence", async () => {
  const response = {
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
  await startRegistration(
    {
      body: {
        name: "Test Client",
        email: "client@example.com",
        phone: "+14155552671",
        password: "long-enough-password",
        confirmPassword: "different-password"
      }
    },
    response
  );
  assert.equal(response.statusCode, 400);
  assert.equal(response.body.message, "Passwords do not match.");
});

test("validates bcrypt-compatible password length", () => {
  assert.equal(validatePassword("long-enough-password"), null);
  assert.match(validatePassword("short"), /at least 8 characters/);
  assert.match(validatePassword("é".repeat(37)), /72 UTF-8 bytes/);
});

test("generates six-digit OTPs and verifies keyed digests", () => {
  const code = generateOtp();
  const secret = "test-only-secret";
  const digest = hashOtp("012345", secret);

  assert.match(code, /^\d{6}$/);
  assert.equal(verifyOtp("012345", digest, secret), true);
  assert.equal(verifyOtp("012346", digest, secret), false);
  assert.equal(verifyOtp("012345", digest, "different-secret"), false);
  assert.equal(verifyOtp("12345", digest, secret), false);
});

test("reads only the client session cookie", () => {
  assert.equal(
    getClientSessionCookie({
      headers: {
        cookie: "theme=light; freelancehub_client_session=token-value; other=1"
      }
    }),
    "token-value"
  );
  assert.equal(
    getClientSessionCookie({ headers: { cookie: "theme=light" } }),
    null
  );
});

test("creates a role-scoped JWT and an httpOnly session cookie", (context) => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-jwt-secret-with-at-least-32-bytes";
  context.after(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  });

  const token = createClientToken("client-id", 3);
  const payload = jwt.verify(token, process.env.JWT_SECRET, {
    issuer: "freelancehub"
  });

  assert.equal(payload.sub, "client-id");
  assert.equal(payload.role, "client");
  assert.equal(payload.authVersion, 3);
  assert.equal(clientCookieOptions().httpOnly, true);
  assert.equal(clientCookieOptions().sameSite, "lax");
});

test("public client data omits password and reset credentials", () => {
  assert.deepEqual(
    toPublicClient({
      _id: "client-id",
      name: "Test Client",
      email: "client@example.com",
      phone: "+14155552671",
      githubUrl: "https://github.com/test-client",
      linkedinUrl: "https://www.linkedin.com/in/test-client",
      emailVerified: true,
      passwordHash: "private",
      passwordResetOtpHash: "private"
    }),
    {
      id: "client-id",
      name: "Test Client",
      email: "client@example.com",
      phone: "+14155552671",
      githubUrl: "https://github.com/test-client",
      linkedinUrl: "https://www.linkedin.com/in/test-client",
      location: "",
      companyName: "",
      companyDescription: "",
      websiteUrl: "",
      avatarUrl: "",
      avatarUpdatedAt: null,
      notificationPreferences: {},
      emailVerified: true,
      approvalStatus: "approved"
    }
  );
});
