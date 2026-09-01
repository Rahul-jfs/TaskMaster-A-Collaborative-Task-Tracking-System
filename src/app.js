require("express-async-errors");

const express = require("express");

const cors = require("cors");

const helmet = require("helmet");

const cookieParser = require("cookie-parser");

const path = require("path");

const { clientUrl, uploadDir } = require("./config/env");

const authRoutes = require("./routes/authRoutes");

const teamRoutes = require("./routes/teamRoutes");

const taskRoutes = require("./routes/taskRoutes");

const notFound = require("./middleware/notFound");

const errorHandler = require("./middleware/errorHandler");

const app = express();

/*
 * Security middleware
 */

app.use(helmet());

app.use(
  cors({
    origin: clientUrl,
    credentials: true,
  }),
);

/*
 * Body parsing
 */

app.use(
  express.json({
    limit: "1mb",
  }),
);

app.use(cookieParser());

/*
 * Static file access
 */

app.use("/uploads", express.static(path.resolve(uploadDir)));

/*
 * Health check
 */

app.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "TaskFlow API is healthy",
  });
});

/*
 * API routes
 */

app.use("/api/auth", authRoutes);

app.use("/api/teams", teamRoutes);

app.use("/api/tasks", taskRoutes);

/*
 * Error handling
 */

app.use(notFound);

app.use(errorHandler);

module.exports = app;
