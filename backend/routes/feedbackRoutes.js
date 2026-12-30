const express = require("express");
const { submitSiteFeedback } = require("../controllers/adminOperationsController");

const router = express.Router();
router.post("/", submitSiteFeedback);

module.exports = router;
