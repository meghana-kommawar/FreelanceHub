const GEMINI_API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

function cosineSimilarity(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
    throw new Error("Gemini returned incompatible embeddings.");
  }

  let dotProduct = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;
  for (let index = 0; index < left.length; index += 1) {
    dotProduct += left[index] * right[index];
    leftMagnitude += left[index] ** 2;
    rightMagnitude += right[index] ** 2;
  }

  if (!leftMagnitude || !rightMagnitude) {
    throw new Error("Gemini returned an empty embedding.");
  }
  return dotProduct / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude));
}

function removeContactDetails(text) {
  return String(text || "")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[contact removed]")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "[link removed]")
    .replace(/\+?\d[\d\s().-]{6,}\d/g, "[number removed]");
}

async function createEmbeddings(texts) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const error = new Error("Gemini matching is not configured.");
    error.code = "MATCHING_NOT_CONFIGURED";
    throw error;
  }

  const model = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-2";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(
      `${GEMINI_API_BASE}/${encodeURIComponent(model)}:batchEmbedContents`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          requests: texts.map((text) => ({
            model: `models/${model}`,
            content: { parts: [{ text }] }
          }))
        }),
        signal: controller.signal
      }
    );
    const result = await response.json();
    if (!response.ok || !Array.isArray(result.embeddings)) {
      const error = new Error("Gemini embedding request failed.");
      error.providerStatus = response.status;
      error.providerMessage = result.error?.message || "";
      throw error;
    }
    return result.embeddings.map(({ values }) => values);
  } finally {
    clearTimeout(timeout);
  }
}

async function rankFreelancers(project, freelancers) {
  if (!freelancers.length) return [];

  const projectQuery =
    `task: search result | query: ${removeContactDetails(project.title)}. ` +
    `Category: ${removeContactDetails(project.category)}. ` +
    `Required skills: ${removeContactDetails(project.requiredSkills)}. ` +
    `Requirements: ${removeContactDetails(project.description)}. ` +
    `Budget range: ${project.minimumBudget ?? project.budget ?? "not specified"} to ` +
    `${project.maximumBudget ?? project.budget ?? "not specified"} INR. ` +
    `Expected timeline: ${removeContactDetails(project.timeline)}. ` +
    `Experience level: ${removeContactDetails(project.experienceLevel)}`;
  const freelancerDocuments = freelancers.map(
    (freelancer) =>
      `title: freelancer profile | skills: ${removeContactDetails(freelancer.skills)}. ` +
      `Professional title: ${removeContactDetails(freelancer.professionalTitle)}. ` +
      `Experience: ${freelancer.experienceYears || 0} years. ` +
      `Hourly rate: ${freelancer.hourlyRate ?? "not specified"} INR. ` +
      `Availability: ${removeContactDetails(freelancer.availability)}. ` +
      `Summary: ${removeContactDetails(freelancer.professionalSummary)}`
  );
  const embeddings = await createEmbeddings([projectQuery, ...freelancerDocuments]);
  if (embeddings.length !== freelancers.length + 1) {
    throw new Error("Gemini returned an incomplete matching response.");
  }

  return freelancers
    .map((freelancer, index) => ({
      freelancer,
      score: Math.max(0, Math.min(100, cosineSimilarity(embeddings[0], embeddings[index + 1]) * 100))
    }))
    .sort((left, right) => right.score - left.score)
    .map(({ freelancer, score }) => ({
      ...freelancer,
      matchScore: Math.round(score)
    }));
}

async function rankProjects(freelancer, projects) {
  if (!projects.length) return [];

  const freelancerQuery =
    `task: search result | query: ${removeContactDetails(freelancer.professionalTitle)}. ` +
    `Skills: ${removeContactDetails(freelancer.skills)}. ` +
    `Experience years: ${freelancer.experienceYears || 0}. ` +
    `Hourly rate: ${freelancer.hourlyRate ?? "not specified"} INR. ` +
    `Availability: ${removeContactDetails(freelancer.availability)}. ` +
    `Experience: ${removeContactDetails(freelancer.professionalSummary)}`;
  const projectDocuments = projects.map(
    (project) =>
      `title: ${removeContactDetails(project.title)} | text: ` +
      `${removeContactDetails(project.category)}. ` +
      `Required skills: ${removeContactDetails(project.requiredSkills)}. ` +
      `Budget range: ${project.minimumBudget ?? project.budget ?? "not specified"} to ` +
      `${project.maximumBudget ?? project.budget ?? "not specified"} INR. ` +
      `Deadline: ${project.deadline ? new Date(project.deadline).toISOString().slice(0, 10) : "not specified"}. ` +
      `Experience: ${removeContactDetails(project.experienceLevel)}. ` +
      `${removeContactDetails(project.description).slice(0, 1200)}`
  );
  const embeddings = await createEmbeddings([freelancerQuery, ...projectDocuments]);
  if (embeddings.length !== projects.length + 1) {
    throw new Error("Gemini returned an incomplete matching response.");
  }

  return projects
    .map((project, index) => ({
      project,
      score: Math.max(
        0,
        Math.min(100, cosineSimilarity(embeddings[0], embeddings[index + 1]) * 100)
      )
    }))
    .sort((left, right) => right.score - left.score)
    .map(({ project, score }) => ({ ...project, matchScore: Math.round(score) }));
}

module.exports = {
  cosineSimilarity,
  removeContactDetails,
  createEmbeddings,
  rankFreelancers,
  rankProjects
};
