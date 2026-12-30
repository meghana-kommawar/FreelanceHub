const mongoose = require("mongoose");
const Project = require("../models/Project");
const Freelancer = require("../models/Freelancer");
const Review = require("../models/Review");
const { rankFreelancers } = require("../services/geminiMatchingService");

async function getFreelancerMatches(req, res) {
  const { projectId } = req.params;
  if (!mongoose.isValidObjectId(projectId)) {
    return res.status(400).json({
      success: false,
      message: "Project was not found."
    });
  }

  try {
    const project = await Project.findOne({
      _id: projectId,
      client: req.client.id
    })
      .select("title category description requiredSkills budget minimumBudget maximumBudget timeline experienceLevel")
      .lean();
    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project was not found."
      });
    }

    const freelancers = await Freelancer.find({
      emailVerified: true,
      approvalStatus: "approved",
      isBlocked: { $ne: true }
    })
      .select(
        "_id name skills professionalTitle professionalSummary experienceYears " +
        "portfolioUrl githubUrl linkedinUrl certifications workSamples hourlyRate availability profileImageUpdatedAt createdAt"
      )
      .sort({ createdAt: -1 })
      .limit(40)
      .lean();
    const matches = await rankFreelancers(project, freelancers);
    const reviewSummaries = await Review.aggregate([
      { $match: { freelancer: { $in: matches.map(({ _id }) => _id) } } },
      {
        $group: {
          _id: "$freelancer",
          averageRating: { $avg: "$rating" },
          reviewCount: { $sum: 1 }
        }
      }
    ]);
    const ratingsByFreelancer = new Map(
      reviewSummaries.map((summary) => [String(summary._id), summary])
    );

    return res.status(200).json({
      success: true,
      matches: matches.map((freelancer) => {
        const summary = ratingsByFreelancer.get(String(freelancer._id));
        return {
          ...freelancer,
          matchScore: freelancer.matchScore,
          averageRating: summary ? Math.round(summary.averageRating * 10) / 10 : null,
          reviewCount: summary?.reviewCount || 0
        };
      })
    });
  } catch (error) {
    if (error.code === "MATCHING_NOT_CONFIGURED") {
      return res.status(503).json({
        success: false,
        message: "AI matching is not configured. Add GEMINI_API_KEY on the backend."
      });
    }
    console.error("AI freelancer matches could not be calculated:", {
      status: error.providerStatus,
      providerMessage: error.providerMessage,
      message: error.message || String(error)
    });
    return res.status(502).json({
      success: false,
      message: "AI matching is temporarily unavailable. Please try again."
    });
  }
}

module.exports = { getFreelancerMatches };
