const test = require("node:test");
const assert = require("node:assert/strict");
const Freelancer = require("../models/Freelancer");
const UserNotification = require("../models/UserNotification");
const emailService = require("../services/emailService");
const { createUserNotification } = require("../services/notificationService");

async function runFreelancerNotification(preferences) {
  const originalFindById = Freelancer.findById;
  const originalCreate = UserNotification.create;
  const originalSendEmail = emailService.sendNotificationEmail;
  const delivered = [];
  const recipient = "0123456789abcdef01234567";

  Freelancer.findById = () => ({
    select: () => ({
      lean: async () => ({ email: "freelancer@example.test", notificationPreferences: preferences })
    })
  });
  UserNotification.create = async (notification) => ({
    toObject: () => ({ ...notification, recipient })
  });
  emailService.sendNotificationEmail = async (email, notification) => {
    delivered.push({ email, notification });
  };

  try {
    const io = { to: () => ({ emit() {} }) };
    const record = await createUserNotification(
      { get: () => io },
      "freelancer",
      recipient,
      { title: "Application update", detail: "A client replied.", type: "application" }
    );
    await new Promise((resolve) => setImmediate(resolve));
    return { record, delivered };
  } finally {
    Freelancer.findById = originalFindById;
    UserNotification.create = originalCreate;
    emailService.sendNotificationEmail = originalSendEmail;
  }
}

test("freelancer notification preferences control email without suppressing in-app alerts", async () => {
  const { record, delivered } = await runFreelancerNotification({
    applicationUpdates: true,
    emailNotifications: false
  });

  assert.ok(record);
  assert.equal(delivered.length, 0);
});

test("enabled freelancer email notifications use the stored account address", async () => {
  const { record, delivered } = await runFreelancerNotification({
    applicationUpdates: true,
    emailNotifications: true
  });

  assert.ok(record);
  assert.equal(delivered.length, 1);
  assert.equal(delivered[0].email, "freelancer@example.test");
});
