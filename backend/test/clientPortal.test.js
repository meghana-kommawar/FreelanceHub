const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const ClientComplaint = require("../models/ClientComplaint");
const Conversation = require("../models/Conversation");
const Freelancer = require("../models/Freelancer");
const Project = require("../models/Project");
const Review = require("../models/Review");
const {
  createProject,
  createComplaint,
  listFreelancers,
  startConversation,
  updateProjectStatus,
  updateProfile
} = require("../controllers/clientPortalController");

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

test("projects validate required details, budget limits, and lifecycle status", async () => {
  const project = new Project({
    client: new mongoose.Types.ObjectId(),
    title: "Build a client portal",
    category: "Web Development",
    description: "Create a responsive client portal with project management.",
    budget: 2400,
    timeline: "1–2 weeks"
  });

  await project.validate();
  assert.equal(project.status, "open");

  const invalidProject = new Project({
    client: new mongoose.Types.ObjectId(),
    title: "Tiny",
    category: "Web Development",
    description: "Too short.",
    budget: 0,
    timeline: "1 week",
    status: "in progress"
  });
  const validation = await invalidProject.validate().then(
    () => null,
    (error) => error
  );

  assert.ok(validation);
  assert.ok(validation.errors.title);
  assert.ok(validation.errors.description);
  assert.ok(validation.errors.budget);
  assert.ok(validation.errors.status);
});

test("project creation rejects invalid fields before persistence", async () => {
  for (const [body, message] of [
    [
      {
        title: "Tiny",
        category: "Design",
        description: "This description is long enough to be valid.",
        budget: 100,
        timeline: "1 week"
      },
      "Project title must be between 5 and 120 characters."
    ],
    [
      {
        title: "Build a client portal",
        category: "Design",
        description: "This description is long enough to be valid.",
        budget: 0,
        timeline: "1 week"
      },
      "Enter a budget between ₹1 and ₹10,000,000."
    ],
    [
      {
        title: "Build a client portal",
        category: "Design",
        description: "Too short",
        budget: 100,
        timeline: "1 week"
      },
      "Project details must be between 30 and 5,000 characters."
    ]
  ]) {
    const response = createResponse();
    await createProject({ body, client: { id: "client-id" } }, response);
    assert.equal(response.statusCode, 400);
    assert.equal(response.body.message, message);
  }
});

test("project creation validates required skills, deadline, and document links", async () => {
  const validBody = {
    title: "Build a client portal",
    category: "Design",
    description: "This description is long enough to be valid.",
    budget: 10000,
    timeline: "1 month",
    requiredSkills: "React, UX",
    deadline: "2099-12-31",
    experienceLevel: "intermediate",
    freelancerCount: 2,
    attachments: ["https://example.com/brief.pdf"]
  };

  for (const [changes, message] of [
    [{ requiredSkills: "" }, "List the required skills (up to 500 characters)."],
    [{ deadline: "not-a-date" }, "Choose a valid project deadline that is today or later."],
    [{ experienceLevel: "master" }, "Choose a valid experience level."],
    [{ freelancerCount: 0 }, "Choose between 1 and 20 freelancers."],
    [{ attachments: ["http://example.com/brief.pdf"] }, "Attachments must be up to 5 valid HTTPS document links."]
  ]) {
    const response = createResponse();
    await createProject(
      { body: { ...validBody, ...changes }, client: { id: "client-id" } },
      response
    );
    assert.equal(response.statusCode, 400);
    assert.equal(response.body.message, message);
  }
});

test("client complaints validate content and default to submitted", async () => {
  const complaint = new ClientComplaint({
    client: new mongoose.Types.ObjectId(),
    subject: "Milestone payment question",
    category: "payment",
    description: "Please review the payment status for my completed project."
  });
  await complaint.validate();
  assert.equal(complaint.status, "submitted");

  const response = createResponse();
  await createComplaint(
    {
      client: { id: new mongoose.Types.ObjectId().toString() },
      body: { subject: "Too short", category: "other", description: "No" }
    },
    response,
    (error) => {
      throw error;
    }
  );
  assert.equal(response.statusCode, 400);
});

test("clients can start a conversation only for an open owned project and approved freelancer", async () => {
  const originals = {
    projectFindOne: Project.findOne,
    freelancerFindOne: Freelancer.findOne,
    conversationFindOne: Conversation.findOne,
    conversationCreate: Conversation.create
  };
  const clientId = new mongoose.Types.ObjectId();
  const projectId = new mongoose.Types.ObjectId();
  const freelancerId = new mongoose.Types.ObjectId();
  const conversationId = new mongoose.Types.ObjectId();
  let projectFilter;
  let freelancerFilter;

  Project.findOne = (filter) => {
    projectFilter = filter;
    return {
      select: async () => ({ _id: projectId, client: clientId })
    };
  };
  Freelancer.findOne = (filter) => {
    freelancerFilter = filter;
    return { select: async () => ({ _id: freelancerId }) };
  };
  Conversation.findOne = async () => null;
  Conversation.create = async (value) => ({ ...value, _id: conversationId });

  const response = createResponse();
  try {
    await startConversation(
      {
        body: { projectId: String(projectId), freelancerId: String(freelancerId) },
        client: { id: String(clientId) }
      },
      response,
      (error) => {
        throw error;
      }
    );
  } finally {
    Project.findOne = originals.projectFindOne;
    Freelancer.findOne = originals.freelancerFindOne;
    Conversation.findOne = originals.conversationFindOne;
    Conversation.create = originals.conversationCreate;
  }

  assert.equal(projectFilter.client, String(clientId));
  assert.equal(projectFilter.status, "open");
  assert.equal(freelancerFilter.emailVerified, true);
  assert.equal(freelancerFilter.approvalStatus, "approved");
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.conversationId, String(conversationId));
});

test("freelancer directory filters by text, category, and experience range", async () => {
  const originalFind = Freelancer.find;
  const originalAggregate = Review.aggregate;
  let capturedQuery;
  Freelancer.find = (query) => {
    capturedQuery = query;
    return {
      select() { return this; },
      sort() { return this; },
      limit() { return this; },
      async lean() { return []; }
    };
  };
  Review.aggregate = async () => [];
  const response = createResponse();
  try {
    await listFreelancers(
      {
        query: {
          q: "React",
          category: "Web Development",
          experienceRange: "2-5"
        }
      },
      response
    );
  } finally {
    Freelancer.find = originalFind;
    Review.aggregate = originalAggregate;
  }

  assert.equal(capturedQuery.emailVerified, true);
  assert.equal(capturedQuery.approvalStatus, "approved");
  assert.deepEqual(capturedQuery.experienceYears, { $gte: 2, $lte: 5 });
  assert.equal(capturedQuery.$and.length, 2);
  assert.equal(response.statusCode, 200);
});

test("project status and client profile updates reject invalid input", async () => {
  const invalidStatusResponse = createResponse();
  await updateProjectStatus(
    {
      params: { projectId: new mongoose.Types.ObjectId().toString() },
      body: { status: "in progress" },
      client: { id: "client-id" }
    },
    invalidStatusResponse
  );
  assert.equal(invalidStatusResponse.statusCode, 400);

  const invalidProfileResponse = createResponse();
  await updateProfile(
    {
      body: {
        name: "Client Name",
        phone: "not a phone number",
        githubUrl: "",
        linkedinUrl: ""
      },
      client: { id: "client-id" }
    },
    invalidProfileResponse
  );
  assert.equal(invalidProfileResponse.statusCode, 400);
  assert.equal(invalidProfileResponse.body.message, "Enter a valid phone number.");
});
