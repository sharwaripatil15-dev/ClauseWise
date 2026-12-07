const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/auth.routes");
const documentRoutes = require("./routes/document.routes");
const errorHandler = require("./middleware/error.middleware");

const app = express();
app.use(cors());
app.use(express.json());
app.get("/api/health", (req, res) => {
  res.status(200).json({ success: true, message: "Server is running" });
});
app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);
app.use(errorHandler);

module.exports = app;