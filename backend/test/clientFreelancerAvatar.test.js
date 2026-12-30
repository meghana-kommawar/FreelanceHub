const test = require("node:test");
const assert = require("node:assert/strict");
const Freelancer = require("../models/Freelancer");
const { getFreelancerAvatar } = require("../controllers/clientPortalController");

function createResponse() {
  return {
    statusCode: null,
    headers: {},
    status(statusCode) { this.statusCode = statusCode; return this; },
    set(name, value) { this.headers[name] = value; return this; },
    send(value) { this.body = value; return this; },
    json(value) { this.body = value; return this; }
  };
}

test("client freelancer avatar lookup is restricted to verified approved unblocked profiles", async () => {
  const originalFindOne = Freelancer.findOne;
  const image = Buffer.from([1, 2, 3]);
  const freelancerId = "0123456789abcdef01234567";
  let query;
  Freelancer.findOne = (value) => {
    query = value;
    return {
      select: async () => ({
        profileImage: image,
        profileImageContentType: "image/png"
      })
    };
  };

  const response = createResponse();
  try {
    await getFreelancerAvatar({ params: { freelancerId } }, response, (error) => { throw error; });
  } finally {
    Freelancer.findOne = originalFindOne;
  }

  assert.deepEqual(query, {
    _id: freelancerId,
    emailVerified: true,
    approvalStatus: "approved",
    isBlocked: { $ne: true }
  });
  assert.equal(response.statusCode, 200);
  assert.equal(response.headers["Cache-Control"], "private, no-store");
  assert.deepEqual(response.body, image);
});

test("client freelancer avatar endpoint rejects malformed profile IDs", async () => {
  const response = createResponse();
  await getFreelancerAvatar({ params: { freelancerId: "invalid" } }, response);
  assert.equal(response.statusCode, 400);
});
