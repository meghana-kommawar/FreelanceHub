const test = require("node:test");
const assert = require("node:assert/strict");
const Client = require("../models/Client");
const Freelancer = require("../models/Freelancer");
const Project = require("../models/Project");
const {
  getDashboardSummary,
  listManagedAccounts,
  listAccountApprovals,
  updateAccountApproval
} = require("../controllers/adminController");
const requireAdmin = require("../middleware/requireAdmin");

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

test("admin client directory returns real profiles and associated project counts", async () => {
  const originalClientFind = Client.find;
  const originalClientCount = Client.countDocuments;
  const originalProjectAggregate = Project.aggregate;
  const clientId = "0123456789abcdef01234567";
  Client.find = () => ({
    select() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    async lean() {
      return [{
        _id: clientId,
        name: "Real Client",
        email: "real@example.com",
        phone: "1234567890",
        emailVerified: true,
        approvalStatus: "approved"
      }];
    }
  });
  Client.countDocuments = async () => 1;
  Project.aggregate = async () => [{ _id: clientId, projectCount: 3 }];

  const response = createResponse();
  try {
    await listManagedAccounts({ params: { type: "clients" } }, response);
  } finally {
    Client.find = originalClientFind;
    Client.countDocuments = originalClientCount;
    Project.aggregate = originalProjectAggregate;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.accounts[0].name, "Real Client");
  assert.equal(response.body.accounts[0].projectCount, 3);
  assert.equal(response.body.accounts[0].approvalStatus, "approved");
});

test("admin pending queue includes existing accounts without an approval field", async () => {
  const originalFind = Client.find;
  let capturedQuery;
  const queryChain = {
    select() {
      return this;
    },
    sort() {
      return this;
    },
    limit() {
      return this;
    },
    async lean() {
      return [
        {
          _id: "client-id",
          name: "Legacy Client",
          email: "legacy@example.com",
          emailVerified: true
        }
      ];
    }
  };
  Client.find = (query) => {
    capturedQuery = query;
    return queryChain;
  };

  const response = createResponse();
  try {
    await listAccountApprovals({ query: { type: "clients" } }, response);
  } finally {
    Client.find = originalFind;
  }

  assert.equal(capturedQuery.emailVerified, true);
  assert.ok(capturedQuery.$or.some((entry) => entry.approvalStatus.$exists === false));
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.accounts[0].approvalStatus, "pending");
});

test("admin decisions only target email-verified accounts and invalidate sessions", async () => {
  const originalFindOneAndUpdate = Client.findOneAndUpdate;
  let capturedFilter;
  let capturedUpdate;
  Client.findOneAndUpdate = (filter, update) => {
    capturedFilter = filter;
    capturedUpdate = update;
    return {
      select: async () => ({
        _id: "0123456789abcdef01234567",
        name: "Client",
        approvalStatus: "approved"
      })
    };
  };

  const response = createResponse();
  try {
    await updateAccountApproval(
      {
        params: {
          type: "clients",
          accountId: "0123456789abcdef01234567"
        },
        body: { status: "approved" }
      },
      response
    );
  } finally {
    Client.findOneAndUpdate = originalFindOneAndUpdate;
  }

  assert.equal(capturedFilter.emailVerified, true);
  assert.equal(capturedUpdate.$set.approvalStatus, "approved");
  assert.equal(capturedUpdate.$inc.authVersion, 1);
  assert.equal(response.statusCode, 200);
});

test("admin approval routes reject requests without an admin token", async () => {
  const response = createResponse();
  let nextCalled = false;
  await requireAdmin(
    { headers: {} },
    response,
    () => {
      nextCalled = true;
    }
  );

  assert.equal(response.statusCode, 401);
  assert.equal(nextCalled, false);
});

test("admin dashboard includes account totals without project content", async () => {
  const models = [
    [Client, { total: 4, approved: 1, pending: 2, rejected: 1 }, "client"],
    [Freelancer, { total: 3, approved: 1, pending: 2, rejected: 0 }, "freelancer"]
  ];
  const originals = models.map(([model]) => ({
    model,
    countDocuments: model.countDocuments,
    find: model.find
  }));
  for (const [model, counts, role] of models) {
    model.countDocuments = async (query) => {
      if (!Object.keys(query).length) return counts.total;
      if (query.approvalStatus === "approved") return counts.approved;
      if (query.approvalStatus === "rejected") return counts.rejected;
      if (query.$or) return counts.pending;
      return 0;
    };
    model.find = () => ({
      select() { return this; },
      sort() { return this; },
      limit() { return this; },
      async lean() {
        return [{
          _id: `${role}-1`,
          name: `${role} user`,
          approvalStatus: "pending",
          createdAt: new Date("2026-11-18T00:00:00.000Z")
        }];
      }
    });
  }

  const response = createResponse();
  try {
    await getDashboardSummary({}, response);
  } finally {
    for (const original of originals) {
      original.model.countDocuments = original.countDocuments;
      original.model.find = original.find;
    }
  }

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.summary.clients.total, 4);
  assert.equal(response.body.summary.clients.pending, 2);
  assert.equal(response.body.summary.freelancers.pending, 2);
  assert.equal(response.body.summary.pendingApprovals, 4);
  assert.equal("projects" in response.body.summary, false);
  assert.equal(
    response.body.activities.some(
      (activity) => activity.type === "client" && activity.status === "pending"
    ),
    true
  );
  assert.equal(
    response.body.activities.some((activity) => activity.type === "project"),
    false
  );
});
