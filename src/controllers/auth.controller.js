const User = require("../models/user.model");
const Session = require("../models/session.model");
const {
  generateToken,
  hashToken,
  getSessionExpiryDate,
} = require("../utils/token");

const REGISTER_FIELDS = ["name", "email", "age", "password"];

const createSessionForUser = async (userId, req) => {
  const token = generateToken();
  const expiresAt = getSessionExpiryDate();
  const userAgent =
    typeof req?.get === "function"
      ? (req.get("user-agent") || "").slice(0, 300)
      : "";
  const ipAddress = typeof req?.ip === "string" ? req.ip.slice(0, 100) : "";

  await Session.create({
    user: userId,
    tokenHash: hashToken(token),
    expiresAt,
    userAgent,
    ipAddress,
  });

  return { token, expiresAt };
};

// POST /api/auth/register - Register a new user and start a session
const register = async (req, res, next) => {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ message: "Request body must be a JSON object" });
    }

    const userData = {};
    for (const field of REGISTER_FIELDS) {
      if (req.body[field] !== undefined) {
        userData[field] = req.body[field];
      }
    }

    if (userData.password !== undefined && typeof userData.password !== "string") {
      return res.status(400).json({ message: "Password must be a string" });
    }

    const user = await User.create(userData);
    const { token, expiresAt } = await createSessionForUser(user._id, req);

    return res.status(201).json({
      message: "User registered successfully",
      token,
      expiresAt,
      data: user,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/auth/login - Authenticate user with bcrypt and create a session
const login = async (req, res, next) => {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ message: "Request body must be a JSON object" });
    }

    const { email, password } = req.body;
    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select("+password");

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const { token, expiresAt } = await createSessionForUser(user._id, req);

    return res.status(200).json({
      message: "Login successful",
      token,
      expiresAt,
      data: user,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /api/auth/logout - Revoke the current session token
const logout = async (req, res, next) => {
  try {
    await Session.deleteOne({ _id: req.session._id });
    return res.status(200).json({ message: "Logout successful" });
  } catch (error) {
    return next(error);
  }
};

// GET /api/auth/me - Return the authenticated user and current session info
const getCurrentUser = async (req, res) => {
  return res.status(200).json({
    data: req.user,
    session: {
      id: req.session._id,
      createdAt: req.session.createdAt,
      expiresAt: req.session.expiresAt,
    },
  });
};

module.exports = {
  register,
  login,
  logout,
  getCurrentUser,
};
