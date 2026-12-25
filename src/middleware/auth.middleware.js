const Session = require("../models/session.model");
const { hashToken } = require("../utils/token");

// Verify Bearer token against an active session in MongoDB
const requireAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Authentication token is required",
      });
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      return res.status(401).json({
        message: "Authentication token is required",
      });
    }

    const tokenHash = hashToken(token);
    const session = await Session.findOne({
      tokenHash,
      expiresAt: { $gt: new Date() },
    }).populate("user");

    if (!session || !session.user) {
      if (session && !session.user) {
        await Session.deleteOne({ _id: session._id });
      }
      return res.status(401).json({
        message: "Invalid or expired token",
      });
    }

    req.user = session.user;
    req.session = session;
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  requireAuth,
};
