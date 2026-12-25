const express = require("express");
const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const { notFound, errorHandler } = require("./middleware/error.middleware");

const app = express();

// Parse incoming JSON request bodies
app.use(express.json());

// Basic health check routes
app.get("/", (req, res) => {
  res.json({ message: "User CRUD API is running" });
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Authentication routes
app.use("/api/auth", authRoutes);

// User CRUD routes
app.use("/api/users", userRoutes);

// Handle unknown routes and errors
app.use(notFound);
app.use(errorHandler);

module.exports = app;
