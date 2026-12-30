const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const Freelancer = require("../models/Freelancer");
const PendingFreelancerRegistration = require("../models/PendingFreelancerRegistration");
const {
  createFreelancerToken,
  freelancerCookieOptions,
  getFreelancerSessionCookie,
  toPublicFreelancer
} = require("../utils/clientAuthUtils");
const {
  startRegistration,
  updateProfile
} = require("../controllers/freelancerAuthController");

test("freelancer models require unique email and profile details", () => {
  assert.equal(Freelancer.schema.path("email").options.unique, true);
  assert.equal(Freelancer.schema.path("skills").isRequired, true);
  assert.equal(Freelancer.schema.path("phone").defaultValue, "");
  assert.equal(Freelancer.schema.path("professionalTitle").options.maxlength, 120);
  assert.deepEqual(Freelancer.schema.path("availability").enumValues, [
    "available",
    "limited",
    "unavailable"
  ]);
  assert.equal(Freelancer.schema.path("passwordHash").options.select, false);
  assert.equal(Freelancer.schema.path("approvalStatus").defaultValue, "pending");
  assert.deepEqual(Freelancer.schema.path("approvalStatus").enumValues, [
    "pending",
    "approved",
    "rejected"
  ]);
  assert.equal(PendingFreelancerRegistration.schema.path("email").options.unique, true);
  assert.equal(PendingFreelancerRegistration.schema.path("skills").isRequired, true);
  assert.equal(
    PendingFreelancerRegistration.schema.indexes().some(
      ([index, options]) =>
        index.expiresAt === 1 && options.expireAfterSeconds === 0
    ),
    true
  );
});

test("freelancer sessions use a role-specific httpOnly cookie", (context) => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-jwt-secret-with-at-least-32-bytes";
  context.after(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  });

  const token = createFreelancerToken("freelancer-id", 2);
  const payload = jwt.verify(token, process.env.JWT_SECRET, {
    issuer: "freelancehub"
  });

  assert.equal(payload.sub, "freelancer-id");
  assert.equal(payload.role, "freelancer");
  assert.equal(payload.authVersion, 2);
  assert.equal(
    getFreelancerSessionCookie({
      headers: {
        cookie: "theme=light; freelancehub_freelancer_session=freelancer-token"
      }
    }),
    "freelancer-token"
  );
  assert.equal(freelancerCookieOptions().httpOnly, true);
  assert.equal(freelancerCookieOptions().sameSite, "lax");
});

test("public freelancer data excludes password hashes", () => {
  assert.deepEqual(
    toPublicFreelancer({
      _id: "freelancer-id",
      name: "Test Freelancer",
      email: "freelancer@example.com",
      location: "",
      profileImageUpdatedAt: null,
      skills: "Design, React",
      portfolioUrl: "https://portfolio.example",
      professionalTitle: "Product Designer",
      professionalSummary: "Product design and frontend implementation.",
      experienceYears: 5,
      githubUrl: "https://github.com/freelancer",
      linkedinUrl: "https://linkedin.com/in/freelancer",
      certifications: [],
      workSamples: [],
      hourlyRate: 2500,
      availability: "limited",
      emailVerified: true,
      passwordHash: "private",
      phone: "+919876543210"
    }),
    {
      id: "freelancer-id",
      name: "Test Freelancer",
      email: "freelancer@example.com",
      phone: "+919876543210",
      location: "",
      profileImageUpdatedAt: null,
      skills: "Design, React",
      portfolioUrl: "https://portfolio.example",
      professionalTitle: "Product Designer",
      professionalSummary: "Product design and frontend implementation.",
      experienceYears: 5,
      githubUrl: "https://github.com/freelancer",
      linkedinUrl: "https://linkedin.com/in/freelancer",
      certifications: [],
      workSamples: [],
      hourlyRate: 2500,
      availability: "limited",
      notificationPreferences: {
        projectUpdates: true,
        messages: true,
        emailNotifications: true,
        projectRecommendations: true,
        applicationUpdates: true,
        taskUpdates: true,
        paymentNotifications: true
      },
      emailVerified: true,
      approvalStatus: "pending"
    }
  );
});

test("freelancer profile rejects invalid phone data before database access", async () => {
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
  await updateProfile(
    {
      freelancer: { id: "freelancer-id" },
      body: {
        name: "Test Freelancer",
        skills: "Design, React",
        phone: "not-a-phone",
        experienceYears: 3,
        hourlyRate: "",
        availability: "available",
        notificationPreferences: { projectUpdates: true, messages: true }
      }
    },
    response
  );
  assert.equal(response.statusCode, 400);
  assert.match(response.body.message, /phone number/i);
});

test("freelancer registration rejects invalid profile data before persistence", async () => {
  for (const [body, expectedMessage] of [
    [
      {
        name: "Test Freelancer",
        email: "freelancer@example.com",
        skills: "",
        password: "long-enough-password"
      },
      "Enter your skills (2 to 500 characters)."
    ],
    [
      {
        name: "Test Freelancer",
        email: "freelancer@example.com",
        skills: "Design, React",
        portfolioUrl: "http://portfolio.example",
        password: "long-enough-password"
      },
      "Enter a valid HTTPS portfolio URL."
    ]
  ]) {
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
    assert.equal(response.body.message, expectedMessage);
  }
});
