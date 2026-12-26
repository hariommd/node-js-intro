const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }, // MongoDB TTL index removes expired sessions
    },
    userAgent: {
      type: String,
      default: "",
      maxlength: 300,
    },
    ipAddress: {
      type: String,
      default: "",
      maxlength: 100,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.tokenHash;
        return ret;
      },
    },
    toObject: {
      transform: (_doc, ret) => {
        delete ret.tokenHash;
        return ret;
      },
    },
  }
);

const Session = mongoose.model("Session", sessionSchema);

module.exports = Session;
