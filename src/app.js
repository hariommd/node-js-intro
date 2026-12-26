const fs = require("fs");
const path = require("path");
const express = require("express");
const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const adminRoutes = require("./routes/admin.routes");
const ragRoutes = require("./routes/rag.routes");
const { notFound, errorHandler } = require("./middleware/error.middleware");

const app = express();

// Trust the first reverse proxy (e.g. Nginx on EC2) so req.ip is accurate
app.set("trust proxy", 1);

// Parse incoming JSON request bodies
app.use(express.json());

// Basic health check route
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Authentication routes
app.use("/api/auth", authRoutes);

// Admin-only routes (users overview, roles, active sessions)
app.use("/api/admin", adminRoutes);

// User CRUD routes (admin-only)
app.use("/api/users", userRoutes);

// RAG PDF upload and Q&A routes (authenticated users)
app.use("/api/rag", ragRoutes);

// Serve built React + Vite frontend when frontend/dist exists
const frontendDist = path.resolve(__dirname, "../frontend/dist");
const frontendIndex = path.join(frontendDist, "index.html");

if (fs.existsSync(frontendIndex)) {
  app.use(express.static(frontendDist));

  // Express 5-safe SPA fallback for non-API GET routes
  app.use((req, res, next) => {
    if (
      req.method === "GET" &&
      !req.path.startsWith("/api/") &&
      req.path !== "/api" &&
      !req.path.startsWith("/assets/")
    ) {
      return res.sendFile(frontendIndex);
    }
    return next();
  });
} else {
  app.get("/", (req, res) => {
    res.json({ message: "User CRUD API is running" });
  });
}

// Handle unknown routes and errors
app.use(notFound);
app.use(errorHandler);

module.exports = app;
