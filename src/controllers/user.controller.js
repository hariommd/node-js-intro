const User = require("../models/user.model");
const Session = require("../models/session.model");

const ALLOWED_FIELDS = ["name", "email", "age", "password", "role"];

const pickUserFields = (body) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return null;
  }

  const data = {};
  for (const field of ALLOWED_FIELDS) {
    if (body[field] !== undefined) {
      data[field] = body[field];
    }
  }
  return data;
};

// POST /api/users - Create a new user
const createUser = async (req, res, next) => {
  try {
    const userData = pickUserFields(req.body);
    if (!userData) {
      return res.status(400).json({ message: "Request body must be a JSON object" });
    }

    if (userData.password !== undefined && typeof userData.password !== "string") {
      return res.status(400).json({ message: "Password must be a string" });
    }

    const user = await User.create(userData);
    return res.status(201).json({
      message: "User created successfully",
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/users - Get all users
const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    return res.status(200).json({
      count: users.length,
      data: users,
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/users/:id - Get a single user by ID
const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json({ data: user });
  } catch (error) {
    next(error);
  }
};

// PUT / PATCH /api/users/:id - Update a user by ID
const updateUser = async (req, res, next) => {
  try {
    const updates = pickUserFields(req.body);
    if (!updates || Object.keys(updates).length === 0) {
      return res.status(400).json({
        message:
          "Provide at least one valid field to update (name, email, age, password, role)",
      });
    }

    if (updates.password !== undefined && typeof updates.password !== "string") {
      return res.status(400).json({ message: "Password must be a string" });
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (
      updates.role !== undefined &&
      user._id.equals(req.user._id) &&
      updates.role !== "admin"
    ) {
      return res.status(400).json({
        message: "You cannot remove your own admin role",
      });
    }

    const passwordUpdated = updates.password !== undefined;
    Object.assign(user, updates);
    await user.save();

    if (passwordUpdated) {
      await Session.deleteMany({ user: user._id });
    }

    return res.status(200).json({
      message: "User updated successfully",
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/users/:id - Delete a user by ID
const deleteUser = async (req, res, next) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({
        message: "You cannot delete your own account while signed in",
      });
    }

    const user = await User.findByIdAndDelete(req.params.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    await Session.deleteMany({ user: user._id });

    return res.status(200).json({
      message: "User deleted successfully",
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
};
