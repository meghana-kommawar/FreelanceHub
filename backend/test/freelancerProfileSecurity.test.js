const test = require("node:test");
const assert = require("node:assert/strict");
const Freelancer = require("../models/Freelancer");
const { updateProfile } = require("../controllers/freelancerAuthController");

function createResponse() {
  return {
    statusCode: null,
    status(statusCode) { this.statusCode = statusCode; return this; },
    json(value) { this.body = value; return this; }
  };
}

test("profile updates do not allow self-service approval or email changes", async () => {
  const originalFindById = Freelancer.findById;
  const account = {
    _id: "1123456789abcdef01234567",
    name: "Freelancer",
    email: "verified@example.com",
    emailVerified: true,
    approvalStatus: "pending",
    skills: "JavaScript",
    notificationPreferences: { projectUpdates: true, messages: true },
    save: async function save() { return this; }
  };
  Freelancer.findById = async () => account;
  const response = createResponse();
  try {
    await updateProfile({
      freelancer: { id: account._id },
      body: {
        name: "Updated Freelancer",
        email: "attacker@example.com",
        approvalStatus: "approved",
        skills: "JavaScript, React",
        professionalTitle: "Frontend developer",
        professionalSummary: "Builds accessible web applications.",
        phone: "",
        location: "Pune, India",
        experienceYears: 0,
        hourlyRate: 500,
        portfolioUrl: "",
        githubUrl: "",
        linkedinUrl: "",
        certifications: [],
        workSamples: [],
        availability: "available",
        notificationPreferences: { projectUpdates: true, messages: true }
      }
    }, response);
  } finally {
    Freelancer.findById = originalFindById;
  }
  assert.equal(response.statusCode, 200);
  assert.equal(account.email, "verified@example.com");
  assert.equal(account.approvalStatus, "pending");
  assert.equal(account.location, "Pune, India");
  assert.equal(account.experienceYears, 0);
});
