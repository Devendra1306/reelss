const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", "..", ".env") });

let cachedPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (cachedPromise) {
    return cachedPromise;
  }

  const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/bytewire";
  cachedPromise = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000
    })
    .then((conn) => {
      console.log(`MongoDB Connected: ${conn.connection.host}`);
      return conn.connection;
    })
    .catch((error) => {
      cachedPromise = null;
      console.error(`MongoDB Connection Error: ${error.message}`);
      throw error;
    });

  return cachedPromise;
};

module.exports = connectDB;
