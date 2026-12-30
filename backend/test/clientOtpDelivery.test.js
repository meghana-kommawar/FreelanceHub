const test = require("node:test");
const assert = require("node:assert/strict");
const nodemailer = require("nodemailer");
const Client = require("../models/Client");
const PendingClientRegistration = require("../models/PendingClientRegistration");
const { startRegistration } = require("../controllers/clientAuthController");
const { verifyOtp } = require("../utils/clientAuthUtils");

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

test("registration OTPs go to their own pending registration emails", async (context) => {
  const environmentKeys = [
    "EMAIL_HOST",
    "EMAIL_PORT",
    "EMAIL_USER",
    "EMAIL_PASSWORD",
    "EMAIL_FROM",
    "OTP_SECRET"
  ];
  const previousEnvironment = Object.fromEntries(
    environmentKeys.map((key) => [key, process.env[key]])
  );
  const originalCreateTransport = nodemailer.createTransport;
  const originalClientFindOne = Client.findOne;
  const originalPendingFindOne = PendingClientRegistration.findOne;
  const originalPendingFindOneAndUpdate = PendingClientRegistration.findOneAndUpdate;
  const originalPendingSave = PendingClientRegistration.prototype.save;
  const registrations = [];
  const messages = [];

  process.env.EMAIL_HOST = "smtp.example.test";
  process.env.EMAIL_PORT = "587";
  process.env.EMAIL_USER = "smtp-user";
  process.env.EMAIL_PASSWORD = "test-only-password";
  process.env.EMAIL_FROM = "FreelanceHub <no-reply@example.test>";
  process.env.OTP_SECRET = "test-otp-secret-with-at-least-32-bytes";
  nodemailer.createTransport = () => ({
    sendMail: async (message) => {
      messages.push(message);
      return {
        messageId: `mock-registration-${messages.length}`,
        accepted: [message.to],
        rejected: []
      };
    }
  });
  Client.findOne = () => ({ select: async () => null });
  PendingClientRegistration.findOne = async () => null;
  PendingClientRegistration.prototype.save = async function save() {
    registrations.push(this);
    return this;
  };
  PendingClientRegistration.findOneAndUpdate = async (filter, update) => {
    const registration = registrations.find(
      (item) => String(item._id) === String(filter._id)
    );
    Object.assign(registration, update.$set);
    return registration;
  };

  context.after(() => {
    nodemailer.createTransport = originalCreateTransport;
    Client.findOne = originalClientFindOne;
    PendingClientRegistration.findOne = originalPendingFindOne;
    PendingClientRegistration.findOneAndUpdate = originalPendingFindOneAndUpdate;
    PendingClientRegistration.prototype.save = originalPendingSave;
    for (const key of environmentKeys) {
      if (previousEnvironment[key] === undefined) delete process.env[key];
      else process.env[key] = previousEnvironment[key];
    }
  });

  const users = [
    { email: "first.user@gmail.com", phone: "+14155552671" },
    { email: "second.user@outlook.com", phone: "+14155552672" }
  ];
  for (const [index, user] of users.entries()) {
    const response = createResponse();
    await startRegistration(
      {
        body: {
          name: `Client ${index + 1}`,
          email: user.email,
          phone: user.phone,
          password: "long-enough-password",
          confirmPassword: "long-enough-password"
        }
      },
      response
    );
    assert.equal(response.statusCode, 201);
  }

  assert.deepEqual(
    messages.map(({ to }) => to),
    users.map(({ email }) => email)
  );
  const codes = messages.map(({ text }) => (
    text.match(/verification code is: (\d{6})/)[1]
  ));
  assert.equal(verifyOtp(codes[0], registrations[0].emailOtpHash), true);
  assert.equal(verifyOtp(codes[1], registrations[1].emailOtpHash), true);
  assert.equal(verifyOtp(codes[0], registrations[1].emailOtpHash), false);
  assert.equal(verifyOtp(codes[1], registrations[0].emailOtpHash), false);
});
