
require("dotenv").config();

const env = process.env.NODE_ENV || "development";
const PORT = process.env.PORT || 3001;

const express = require("express");
const cors = require("cors");

const { sequelize } = require("./models");
const errorHandler = require("./middleware/errorHandler");

const usersRoutes = require("./routes/users");
const userRoutes = require("./routes/user");
const articlesRoutes = require("./routes/articles");
const profilesRoutes = require("./routes/profiles");
const tagsRoutes = require("./routes/tags");

const app = express();

app.use(cors());
app.use(express.json());

if (env === "production") {
  app.use(express.static("../frontend/dist"));
} else {
  app.get("/", (req, res) =>
    res.json({ status: "API is running on /api" }),
  );
}

app.use("/api/users", usersRoutes);
app.use("/api/user", userRoutes);
app.use("/api/articles", articlesRoutes);
app.use("/api/profiles", profilesRoutes);
app.use("/api/tags", tagsRoutes);

app.get("/*any", (req, res) =>
  res.status(404).json({ errors: { body: ["Not found"] } }),
);

app.use(errorHandler);

async function startServer() {
  try {
    await sequelize.authenticate();

    console.log(
      `Connection with ${env} database has been established.`,
    );

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Unable to connect to the database:", error);
    process.exit(1);
  }
}

startServer();
// Phase 3 backend pipeline trigger test
// Phase 3 backend trigger verification - December 1 2026
// Backend trigger retest after GitHub connection authorization - December 1 2026
// Phase 3 backend-only path filter verification - December 1 2026
