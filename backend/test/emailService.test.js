const test = require("node:test");
const assert = require("node:assert/strict");
const nodemailer = require("nodemailer");

test("mocked OTP delivery keeps each user's recipient and code together", async (context) => {
  const environmentKeys = [
    "EMAIL_HOST",
    "EMAIL_PORT",
    "EMAIL_USER",
    "EMAIL_PASSWORD",
    "EMAIL_FROM"
  ];
  const previousEnvironment = Object.fromEntries(
    environmentKeys.map((key) => [key, process.env[key]])
  );
  const originalCreateTransport = nodemailer.createTransport;
  const messages = [];

  process.env.EMAIL_HOST = "smtp.example.test";
  process.env.EMAIL_PORT = "587";
  process.env.EMAIL_USER = "smtp-user";
  process.env.EMAIL_PASSWORD = "test-only-password";
  process.env.EMAIL_FROM = "FreelanceHub <no-reply@example.test>";
  nodemailer.createTransport = () => ({
    sendMail: async (message) => {
      messages.push(message);
      return {
        messageId: `mock-message-${messages.length}`,
        accepted: [message.to],
        rejected: []
      };
    }
  });

  context.after(() => {
    nodemailer.createTransport = originalCreateTransport;
    for (const key of environmentKeys) {
      if (previousEnvironment[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previousEnvironment[key];
      }
    }
  });

  const { sendEmailOtp, sendPasswordResetOtp } = require("../services/emailService");

  await sendEmailOtp("first.user@gmail.com", "123456");
  await sendPasswordResetOtp("second.user@outlook.com", "654321");

  assert.equal(messages.length, 2);
  assert.equal(messages[0].to, "first.user@gmail.com");
  assert.match(messages[0].text, /123456/);
  assert.equal(messages[1].to, "second.user@outlook.com");
  assert.match(messages[1].text, /654321/);
  assert.doesNotMatch(messages[0].text, /654321/);
  assert.doesNotMatch(messages[1].text, /123456/);
});
