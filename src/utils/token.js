const crypto = require("crypto");

const DEFAULT_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const generateToken = () => crypto.randomBytes(32).toString("hex");

const hashToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const getSessionExpiryDate = () =>
  new Date(Date.now() + DEFAULT_SESSION_TTL_MS);

module.exports = {
  generateToken,
  hashToken,
  getSessionExpiryDate,
};
