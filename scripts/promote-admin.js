const path = require("path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

const connectDB = require("../src/config/db");
const User = require("../src/models/user.model");

const rawEmail = process.argv[2];

const run = async () => {
  if (!rawEmail || !rawEmail.trim()) {
    console.error("Usage: npm run promote-admin -- <user-email>");
    process.exit(1);
  }

  const email = rawEmail.trim().toLowerCase();

  try {
    await connectDB();
    const user = await User.findOne({ email });

    if (!user) {
      console.error(`No user found with email: ${email}`);
      console.error("Register the user first, then run this command again.");
      process.exitCode = 1;
      return;
    }

    if (user.role === "admin") {
      console.log(`${user.name} (${user.email}) is already an admin.`);
      return;
    }

    user.role = "admin";
    await user.save();
    console.log(`Promoted ${user.name} (${user.email}) to admin.`);
  } catch (error) {
    console.error("Failed to promote user:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

run();
