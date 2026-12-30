const express = require("express");
const requireFreelancer = require("../middleware/requireFreelancer");
const {
  listOpenProjects,
  acceptProject,
  applyToProject,
  getProjectMatches
} = require("../controllers/freelancerProjectController");

const router = express.Router();

router.use(requireFreelancer);
router.get("/", listOpenProjects);
router.get("/matches", getProjectMatches);
router.post("/:projectId/accept", acceptProject);
router.post("/:projectId/apply", applyToProject);

module.exports = router;
