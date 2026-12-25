const mongoose = require("mongoose");

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI is missing in atlas-credentials.env");
  }

  const dbName = process.env.MONGODB_DB_NAME || "node_js_intro";

  const connection = await mongoose.connect(mongoUri, { dbName });
  console.log(
    `MongoDB connected: ${connection.connection.host}/${connection.connection.name}`
  );
};

module.exports = connectDB;
