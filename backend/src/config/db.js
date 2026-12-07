const mongoose = require("mongoose");
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 3000,
    });
    console.log("MongoDB connected successfully");
  } catch (err) {
    console.warn("MongoDB connection warning:", err.message);
    console.warn("Server will continue running. For full data persistence, start MongoDB or update MONGO_URI in .env");
  }
};

module.exports = connectDB;