const test = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const Client = require("../models/Client");
const Freelancer = require("../models/Freelancer");
const { login: clientLogin } = require("../controllers/clientAuthController");
const {
  login: freelancerLogin
} = require("../controllers/freelancerAuthController");
const { createClientToken, createFreelancerToken } = require("../utils/clientAuthUtils");
const requireClient = require("../middleware/requireClient");
const requireFreelancer = require("../middleware/requireFreelancer");

function createResponse() {
  return {
    statusCode: null,
    cookieWasSet: false,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    },
    cookie() {
      this.cookieWasSet = true;
    }
  };
}

async function assertAccountCannotLogIn(model, login, approvalStatus, message) {
  const originalFindOne = model.findOne;
  const passwordHash = await bcrypt.hash("correct-password", 4);
  model.findOne = () => ({
    select: async () => ({
      _id: "account-id",
      emailVerified: true,
      approvalStatus,
      passwordHash,
      authVersion: 0
    })
  });

  const response = createResponse();
  try {
    await login(
      { body: { email: "account@example.com", password: "correct-password" } },
      response
    );
  } finally {
    model.findOne = originalFindOne;
  }

  assert.equal(response.statusCode, 403);
  assert.equal(response.body.message, message);
  assert.equal(response.cookieWasSet, false);
}

async function assertAccountCanLogIn(model, login, approvalStatus = "approved") {
  const originalSecret = process.env.JWT_SECRET;
  const originalFindOne = model.findOne;
  process.env.JWT_SECRET = "test-jwt-secret-with-at-least-32-bytes";
  const passwordHash = await bcrypt.hash("correct-password", 4);
  model.findOne = () => ({
    select: async () => ({
      _id: "account-id",
      emailVerified: true,
      approvalStatus,
      passwordHash,
      authVersion: 0
    })
  });

  const response = createResponse();
  try {
    await login(
      { body: { email: "account@example.com", password: "correct-password" } },
      response
    );
  } finally {
    model.findOne = originalFindOne;
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  }

  assert.equal(response.statusCode, 200);
  assert.equal(response.cookieWasSet, true);
}

test("email-verified clients do not need admin approval to sign in", async () => {
  await assertAccountCanLogIn(Client, clientLogin, "pending");
  await assertAccountCanLogIn(Client, clientLogin, "approved");
  await assertAccountCannotLogIn(
    Client,
    clientLogin,
    "rejected",
    "Your account has been blocked. Please contact support."
  );
});

test("approved clients and freelancers can sign in", async () => {
  await assertAccountCanLogIn(Client, clientLogin);
  await assertAccountCanLogIn(Freelancer, freelancerLogin);
});

test("pending and rejected freelancers cannot sign in", async () => {
  await assertAccountCannotLogIn(
    Freelancer,
    freelancerLogin,
    "pending",
    "Your account is awaiting admin approval."
  );
  await assertAccountCannotLogIn(
    Freelancer,
    freelancerLogin,
    "rejected",
    "Your account was not approved. Please contact support."
  );
});

test("pending clients can use sessions while pending freelancers remain blocked", async (context) => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-jwt-secret-with-at-least-32-bytes";
  context.after(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  });

  for (const [model, middleware, cookieName, createToken, approvalStatus, allowed] of [
    [
      Client,
      requireClient,
      "freelancehub_client_session",
      createClientToken,
      "pending",
      true
    ],
    [
      Freelancer,
      requireFreelancer,
      "freelancehub_freelancer_session",
      createFreelancerToken,
      "pending",
      false
    ],
    [
      Client,
      requireClient,
      "freelancehub_client_session",
      createClientToken,
      "rejected",
      false
    ]
  ]) {
    const originalFindById = model.findById;
    model.findById = () => ({
      select: async () => ({
        _id: "account-id",
        name: "Pending Account",
        email: "pending@example.com",
        phone: "+14155552671",
        githubUrl: "https://github.com/pending",
        linkedinUrl: "https://www.linkedin.com/in/pending",
        skills: "Design, React",
        portfolioUrl: "",
        approvalStatus,
        authVersion: 0
      })
    });

    const response = createResponse();
    let nextCalled = false;
    try {
      await middleware(
        {
          headers: {
            cookie: `${cookieName}=${createToken("account-id", 0)}`
          }
        },
        response,
        () => {
          nextCalled = true;
        }
      );
    } finally {
      model.findById = originalFindById;
    }

    assert.equal(response.statusCode, allowed ? null : 403);
    assert.equal(nextCalled, allowed);
  }
});
