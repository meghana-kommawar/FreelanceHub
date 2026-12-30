
const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
require("dotenv").config();

const connectDB = require("./config/db");
const adminRoutes = require("./routes/adminRoutes");
const clientAuthRoutes = require("./routes/clientAuthRoutes");
const clientPortalRoutes = require("./routes/clientPortalRoutes");
const freelancerAuthRoutes = require("./routes/freelancerAuthRoutes");
const freelancerProjectRoutes = require("./routes/freelancerProjectRoutes");
const freelancerWorkspaceRoutes = require("./routes/freelancerWorkspaceRoutes");
const createChatRouter = require("./routes/chatRoutes");
const configureChatSocket = require("./socket/chatSocket");
const createContractRouter = require("./routes/contractRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");
const contactRoutes = require("./routes/contactRoutes");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
    credentials: true
  }
});
configureChatSocket(io);
app.set("io", io);

app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
  credentials: true
}));

app.use(express.json({ limit: "10kb" }));

// Main route
app.get("/", (req, res) => {
  res.send("FreelanceHub Backend is Running!");
});

// Admin routes
app.use("/api/admin", adminRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/contact", contactRoutes);

// Client authentication routes
app.use("/api/clients/auth", clientAuthRoutes);
app.use("/api/clients/contracts", createContractRouter("client"));
app.use("/api/clients", clientPortalRoutes);

// Freelancer authentication routes
app.use("/api/freelancers/auth", freelancerAuthRoutes);
app.use("/api/freelancers/contracts", createContractRouter("freelancer"));
app.use("/api/freelancers/projects", freelancerProjectRoutes);
app.use("/api/freelancers/workspace", freelancerWorkspaceRoutes);
app.use("/api/clients/chat", createChatRouter("client"));
app.use("/api/freelancers/chat", createChatRouter("freelancer"));

app.use((error, _req, res, _next) => {
  console.error("API request failed:", error.name);
  const statusCode =
    error.status === 413 || error.statusCode === 413 ? 413 : 500;
  res.status(statusCode).json({
    success: false,
    message:
      statusCode === 413
        ? "Uploaded image must be no larger than 5 MB."
        : "Something went wrong. Please try again."
  });
});

const startServer = async () => {
  await connectDB();

  const PORT = process.env.PORT || 5000;

  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();
