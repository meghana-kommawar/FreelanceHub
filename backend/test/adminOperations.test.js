const test = require("node:test");
const assert = require("node:assert/strict");
const Admin = require("../models/Admin");
const Client = require("../models/Client");
const SiteFeedback = require("../models/SiteFeedback");
const AdminNotification = require("../models/AdminNotification");
const {
  updateAccountBlock,
  submitSiteFeedback,
  updateAdminSettings,
  listAdminNotifications
} = require("../controllers/adminOperationsController");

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

test("site feedback schema validates real user-submitted feedback", async () => {
  const valid = new SiteFeedback({
    fullName: "FreelanceHub User",
    email: "user@example.com",
    userType: "client",
    category: "website",
    rating: 5,
    message: "The project workspace is clear and easy to use."
  });
  await assert.doesNotReject(valid.validate());

  const invalid = new SiteFeedback({
    fullName: "User",
    email: "not-an-email",
    userType: "unknown",
    category: "website",
    rating: 6,
    message: "Short"
  });
  await assert.rejects(invalid.validate());
});

test("admin notifications accept contact and feedback submissions", async () => {
  const contactNotification = new AdminNotification({
    title: "New contact message",
    detail: "Visitor: Help with registration",
    type: "contact",
    href: "/admin/complaints",
    metadata: { contactMessageId: "0123456789abcdef01234567", category: "registration" }
  });
  const feedbackNotification = new AdminNotification({
    title: "New website feedback",
    detail: "Visitor submitted feature feedback (4/5).",
    type: "feedback",
    href: "/admin/feedback",
    metadata: { feedbackId: "2123456789abcdef01234567", category: "feature", rating: 4 }
  });

  await assert.doesNotReject(contactNotification.validate());
  await assert.doesNotReject(feedbackNotification.validate());

  const originalFind = AdminNotification.find;
  const listed = [
    { _id: "1123456789abcdef01234567", type: "contact" },
    { _id: "3123456789abcdef01234567", type: "feedback" }
  ];
  AdminNotification.find = () => ({
    sort: () => ({
      limit: () => ({
        lean: async () => listed
      })
    })
  });
  const response = createResponse();

  try {
    await listAdminNotifications({}, response);
  } finally {
    AdminNotification.find = originalFind;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.notifications[0].type, "contact");
  assert.equal(response.body.notifications[1].type, "feedback");
});

test("admin block action updates account access and invalidates existing sessions", async () => {
  const originalUpdate = Client.findByIdAndUpdate;
  const accountId = "0123456789abcdef01234567";
  let capturedUpdate;
  const account = { _id: accountId, name: "Client", email: "client@example.com", isBlocked: true };
  Client.findByIdAndUpdate = (_filter, update) => {
    capturedUpdate = update;
    return { select: async () => account };
  };

  const response = createResponse();
  try {
    await updateAccountBlock({
      params: { type: "clients", accountId },
      body: { isBlocked: true, reason: "Policy violation" },
      app: { get: () => null }
    }, response);
  } finally {
    Client.findByIdAndUpdate = originalUpdate;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(capturedUpdate.$set.isBlocked, true);
  assert.equal(capturedUpdate.$set.blockReason, "Policy violation");
  assert.equal(capturedUpdate.$inc.authVersion, 1);
});

test("public feedback endpoint persists submitted ratings without requiring authentication", async () => {
  const originalCreate = SiteFeedback.create;
  let capturedFeedback;
  SiteFeedback.create = async (value) => {
    capturedFeedback = value;
    return { _id: "1123456789abcdef01234567" };
  };
  const response = createResponse();
  try {
    await submitSiteFeedback({
      body: {
        fullName: "Visitor",
        email: "visitor@example.com",
        userType: "visitor",
        category: "feature",
        rating: 4,
        message: "Please add project search filters."
      },
      app: { get: () => null }
    }, response);
  } finally {
    SiteFeedback.create = originalCreate;
  }

  assert.equal(response.statusCode, 201);
  assert.equal(capturedFeedback.rating, 4);
  assert.equal(capturedFeedback.email, "visitor@example.com");
});

test("admin settings update only accepts the supported profile and preference fields", async () => {
  const originalUpdate = Admin.findByIdAndUpdate;
  let capturedUpdate;
  Admin.findByIdAndUpdate = (_id, update) => {
    capturedUpdate = update;
    return { select: async () => ({ name: "Platform Admin", email: "admin@example.com", role: "admin" }) };
  };

  const response = createResponse();
  try {
    await updateAdminSettings({
      admin: { _id: "2123456789abcdef01234567" },
      body: {
        name: "Platform Admin",
        notificationPreferences: { feedback: false, emailNotifications: false, projectUpdates: true }
      }
    }, response);
  } finally {
    Admin.findByIdAndUpdate = originalUpdate;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(capturedUpdate.$set.name, "Platform Admin");
  assert.equal(capturedUpdate.$set["notificationPreferences.feedback"], false);
  assert.equal(capturedUpdate.$set["notificationPreferences.emailNotifications"], false);
  assert.equal(capturedUpdate.$set["notificationPreferences.projectUpdates"], true);
});
