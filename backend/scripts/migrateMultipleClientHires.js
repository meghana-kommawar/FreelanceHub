require("dotenv").config();

const mongoose = require("mongoose");
require("../models/Contract");

async function migrate() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is required to migrate contract indexes.");
  }

  await mongoose.connect(process.env.MONGO_URI);
  const contracts = mongoose.connection.collection("contracts");
  const indexes = await contracts.indexes();
  const uniqueProjectIndexes = indexes.filter(
    (index) =>
      index.unique &&
      Object.keys(index.key).length === 1 &&
      index.key.project === 1
  );

  for (const index of uniqueProjectIndexes) {
    await contracts.dropIndex(index.name);
    console.log(`Dropped legacy unique project index: ${index.name}`);
  }

  if (!uniqueProjectIndexes.length) {
    console.log("No legacy unique project index found.");
  }
}

migrate()
  .catch((error) => {
    console.error("Multiple-hire migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
