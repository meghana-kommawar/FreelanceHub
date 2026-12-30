const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Contract = require("../models/Contract");
const Conversation = require("../models/Conversation");
const Freelancer = require("../models/Freelancer");
const Project = require("../models/Project");
const {
  cosineSimilarity,
  removeContactDetails,
  createEmbeddings,
  rankProjects
} = require("../services/geminiMatchingService");
const {
  createContract,
  getContractPaymentQr,
  approveMilestone,
  markContractPaymentSent,
  confirmPaymentReceived
} = require("../controllers/contractController");
const {
  updatePaymentQr
} = require("../controllers/freelancerAuthController");

test("Gemini match scoring validates vectors and removes contact details", () => {
  assert.equal(cosineSimilarity([1, 0], [1, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.throws(() => cosineSimilarity([1], [1, 0]));
  assert.equal(
    removeContactDetails("Contact person@example.com, +91 98765 43210 or https://example.com"),
    "Contact [contact removed], [number removed] or [link removed]"
  );
});

test("Gemini batch embeddings use the configured model and return vectors", async () => {
  const previousFetch = global.fetch;
  const previousApiKey = process.env.GEMINI_API_KEY;
  const previousModel = process.env.GEMINI_EMBEDDING_MODEL;
  process.env.GEMINI_API_KEY = "test-gemini-key";
  process.env.GEMINI_EMBEDDING_MODEL = "gemini-embedding-2";
  global.fetch = async (url, options) => {
    assert.equal(
      url,
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-2:batchEmbedContents"
    );
    assert.equal(options.headers["x-goog-api-key"], "test-gemini-key");
    assert.equal(JSON.parse(options.body).requests.length, 2);
    return {
      ok: true,
      json: async () => ({
        embeddings: [{ values: [1, 0] }, { values: [0, 1] }]
      })
    };
  };
  try {
    assert.deepEqual(await createEmbeddings(["project", "freelancer"]), [
      [1, 0],
      [0, 1]
    ]);
  } finally {
    if (previousFetch === undefined) delete global.fetch;
    else global.fetch = previousFetch;
    if (previousApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousApiKey;
    if (previousModel === undefined) delete process.env.GEMINI_EMBEDDING_MODEL;
    else process.env.GEMINI_EMBEDDING_MODEL = previousModel;
  }
});

test("Gemini ranks open projects against a freelancer profile", async () => {
  const previousFetch = global.fetch;
  const previousApiKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-gemini-key";
  global.fetch = async (_url, options) => {
    assert.equal(JSON.parse(options.body).requests.length, 3);
    return {
      ok: true,
      json: async () => ({
        embeddings: [
          { values: [1, 0] },
          { values: [0.9, 0.1] },
          { values: [0, 1] }
        ]
      })
    };
  };
  try {
    const matches = await rankProjects(
      { professionalTitle: "Frontend developer", skills: "React, CSS" },
      [
        { _id: "design-project", title: "Website UI", category: "Design", description: "React frontend work" },
        { _id: "data-project", title: "Data analysis", category: "Analytics", description: "Build reports" }
      ]
    );
    assert.equal(matches[0]._id, "design-project");
    assert.ok(matches[0].matchScore > matches[1].matchScore);
  } finally {
    if (previousFetch === undefined) delete global.fetch;
    else global.fetch = previousFetch;
    if (previousApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousApiKey;
  }
});

function createResponse() {
  return {
    statusCode: null,
    headers: {},
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    set(name, value) {
      this.headers[name] = value;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    },
    send(value) {
      this.body = value;
      return this;
    }
  };
}

function makeContract(milestoneStatuses, status = "active") {
  return {
    _id: new mongoose.Types.ObjectId(),
    conversation: new mongoose.Types.ObjectId(),
    project: new mongoose.Types.ObjectId(),
    client: new mongoose.Types.ObjectId(),
    freelancer: new mongoose.Types.ObjectId(),
    status,
    milestones: milestoneStatuses.map((milestoneStatus, index) => ({
      _id: new mongoose.Types.ObjectId(),
      title: `Milestone ${index + 1}`,
      amountPaise: 10000,
      status: milestoneStatus
    }))
  };
}

test("contract schema accepts the direct-payment milestone states", async () => {
  const contract = makeContract(["in_progress", "locked"]);
  await new Contract(contract).validate();

  contract.milestones[0].status = "legacy";
  await assert.rejects(new Contract(contract).validate());
});

test("client milestone totals remain within the project budget", async () => {
  const originals = {
    conversationFindOne: Conversation.findOne,
    projectFindOne: Project.findOne,
    projectFindOneAndUpdate: Project.findOneAndUpdate,
    projectUpdateOne: Project.updateOne,
    freelancerFindOne: Freelancer.findOne,
    contractFindOne: Contract.findOne,
    contractFind: Contract.find
  };
  const projectId = new mongoose.Types.ObjectId();
  const clientId = new mongoose.Types.ObjectId();
  const conversation = {
    _id: new mongoose.Types.ObjectId(),
    project: projectId,
    client: clientId,
    freelancer: new mongoose.Types.ObjectId()
  };
  let releasedLock = false;
  Conversation.findOne = async () => conversation;
  Project.findOne = () => ({
    select: async () => ({ _id: projectId, budget: 10000, freelancerCount: 2, status: "open" })
  });
  Project.findOneAndUpdate = () => ({
    select: async () => ({ _id: projectId, budget: 10000, freelancerCount: 2, status: "open" })
  });
  Freelancer.findOne = () => ({ select: async () => ({ _id: conversation.freelancer }) });
  Project.updateOne = async () => {
    releasedLock = true;
  };
  Contract.findOne = async () => null;
  Contract.find = () => ({
    select() {
      return this;
    },
    async lean() {
      return [{ milestones: [{ amountPaise: 999000 }] }];
    }
  });

  try {
    const response = createResponse();
    await createContract(
      {
        params: { conversationId: String(conversation._id) },
        body: { contractAmount: 10001 },
        account: { id: String(clientId) }
      },
      response,
      assert.fail
    );
    assert.equal(response.statusCode, 400);
    assert.match(response.body.message, /project budget/);
    assert.equal(releasedLock, true);
  } finally {
    Conversation.findOne = originals.conversationFindOne;
    Project.findOne = originals.projectFindOne;
    Project.findOneAndUpdate = originals.projectFindOneAndUpdate;
    Project.updateOne = originals.projectUpdateOne;
    Freelancer.findOne = originals.freelancerFindOne;
    Contract.findOne = originals.contractFindOne;
    Contract.find = originals.contractFind;
  }
});

test("client QR retrieval is private and blocked until the final submission", async () => {
  const originals = {
    findOne: Contract.findOne,
    freelancerFindById: Freelancer.findById
  };
  const contract = makeContract(["approved", "in_progress"]);
  let freelancerLookups = 0;
  Contract.findOne = async (filter) => {
    assert.equal(String(filter.client), String(contract.client));
    return contract;
  };
  Freelancer.findById = () => {
    freelancerLookups += 1;
    return {
      select: async () => ({
        paymentQrImage: Buffer.from([1, 2, 3]),
        paymentQrContentType: "image/png"
      })
    };
  };

  try {
    const response = createResponse();
    await getContractPaymentQr(
      {
        params: { contractId: String(contract._id) },
        account: { id: String(contract.client) }
      },
      response,
      assert.fail
    );
    assert.equal(response.statusCode, 409);
    assert.equal(freelancerLookups, 0);

    contract.milestones[1].status = "submitted";
    const availableResponse = createResponse();
    await getContractPaymentQr(
      {
        params: { contractId: String(contract._id) },
        account: { id: String(contract.client) }
      },
      availableResponse,
      assert.fail
    );
    assert.equal(availableResponse.statusCode, 200);
    assert.equal(availableResponse.headers["Cache-Control"], "private, no-store");
    assert.deepEqual(availableResponse.body, Buffer.from([1, 2, 3]));
    assert.equal(freelancerLookups, 1);
  } finally {
    Contract.findOne = originals.findOne;
    Freelancer.findById = originals.freelancerFindById;
  }
});

test("client approval unlocks the next milestone without completing payment", async () => {
  const originals = {
    findOne: Contract.findOne,
    findOneAndUpdate: Contract.findOneAndUpdate
  };
  const contract = makeContract(["submitted", "locked"]);
  const clientId = String(contract.client);
  let filter;
  let update;
  Contract.findOne = async () => contract;
  Contract.findOneAndUpdate = async (query, changes) => {
    filter = query;
    update = changes;
    contract.milestones[0].status = "approved";
    contract.milestones[1].status = "in_progress";
    return contract;
  };

  try {
    const response = createResponse();
    await approveMilestone(
      {
        params: {
          contractId: String(contract._id),
          milestoneId: String(contract.milestones[0]._id)
        },
        account: { id: clientId }
      },
      response,
      assert.fail
    );
    assert.equal(response.statusCode, 200);
    assert.equal(filter.client, clientId);
    assert.equal(update.$set["milestones.$.status"], "approved");
    assert.equal(update.$set["milestones.1.status"], "in_progress");
  } finally {
    Contract.findOne = originals.findOne;
    Contract.findOneAndUpdate = originals.findOneAndUpdate;
  }
});

test("client payment assertion requires completed milestone approvals and QR upload", async () => {
  const originals = {
    findOne: Contract.findOne,
    findOneAndUpdate: Contract.findOneAndUpdate,
    freelancerFindById: Freelancer.findById
  };
  const contract = makeContract(["approved", "submitted"]);
  let update;
  Contract.findOne = async () => contract;
  Freelancer.findById = () => ({
    select: async () => ({ paymentQrImage: Buffer.from([1]) })
  });
  Contract.findOneAndUpdate = async (_filter, changes) => {
    update = changes;
    contract.status = "payment_sent";
    contract.paymentSentAt = new Date();
    contract.milestones[1].status = "payment_sent";
    return contract;
  };

  try {
    const response = createResponse();
    await markContractPaymentSent(
      {
        params: { contractId: String(contract._id) },
        account: { id: String(contract.client) }
      },
      response,
      assert.fail
    );
    assert.equal(response.statusCode, 200);
    assert.equal(update.$set.status, "payment_sent");
    assert.equal(update.$set["milestones.$.status"], "payment_sent");
    assert.match(response.body.message, /freelancer must confirm receipt/);
  } finally {
    Contract.findOne = originals.findOne;
    Contract.findOneAndUpdate = originals.findOneAndUpdate;
    Freelancer.findById = originals.freelancerFindById;
  }
});

test("only the freelancer can confirm receipt after the client marks payment sent", async () => {
  const original = Contract.findOneAndUpdate;
  const contract = makeContract(["approved", "payment_sent"], "completed");
  let filter;
  let update;
  Contract.findOneAndUpdate = async (query, changes) => {
    filter = query;
    update = changes;
    return contract;
  };

  try {
    const response = createResponse();
    await confirmPaymentReceived(
      {
        params: { contractId: String(contract._id) },
        account: { id: String(contract.freelancer) }
      },
      response,
      assert.fail
    );
    assert.equal(response.statusCode, 200);
    assert.equal(filter.freelancer, String(contract.freelancer));
    assert.equal(filter.status, "payment_sent");
    assert.equal(update.$set.status, "completed");
    assert.equal(update.$set["milestones.$[].status"], "paid");
  } finally {
    Contract.findOneAndUpdate = original;
  }
});

test("payment QR uploads require matching PNG/JPEG signatures and stay size limited", async () => {
  const original = Freelancer.findByIdAndUpdate;
  let saved;
  Freelancer.findByIdAndUpdate = (_id, update) => ({
    select: async () => {
      saved = update.$set;
      return { paymentQrImage: update.$set.paymentQrImage };
    }
  });

  try {
    const badResponse = createResponse();
    await updatePaymentQr(
      { body: Buffer.from("not an image"), get: () => "image/png", freelancer: { id: "freelancer" } },
      badResponse
    );
    assert.equal(badResponse.statusCode, 400);

    const tooLargeResponse = createResponse();
    await updatePaymentQr(
      {
        body: Buffer.alloc(5 * 1024 * 1024 + 1),
        get: () => "image/png",
        freelancer: { id: "freelancer" }
      },
      tooLargeResponse
    );
    assert.equal(tooLargeResponse.statusCode, 400);

    const pngHeader = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2cAAAAASUVORK5CYII=",
      "base64"
    );
    const validResponse = createResponse();
    await updatePaymentQr(
      {
        body: pngHeader,
        get: () => "image/png",
        freelancer: { id: "freelancer" }
      },
      validResponse
    );
    assert.equal(validResponse.statusCode, 200);
    assert.equal(saved.paymentQrContentType, "image/png");

    const mismatchedResponse = createResponse();
    await updatePaymentQr(
      {
        body: pngHeader,
        get: () => "image/jpeg",
        freelancer: { id: "freelancer" }
      },
      mismatchedResponse
    );
    assert.equal(mismatchedResponse.statusCode, 400);
  } finally {
    Freelancer.findByIdAndUpdate = original;
  }
});
