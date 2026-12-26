const User = require("../models/user.model");
const Session = require("../models/session.model");

const VALID_ROLES = ["user", "admin"];

const getActiveSessionFilter = () => ({
  expiresAt: { $gt: new Date() },
});

// GET /api/admin/overview - Aggregate user and live session counts
const getOverview = async (req, res, next) => {
  try {
    const activeFilter = getActiveSessionFilter();

    const [totalUsers, adminCount, activeSessions] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "admin" }),
      Session.find(activeFilter).select("user").populate("user", "_id"),
    ]);

    const orphanIds = [];
    const activeUserIds = new Set();

    for (const session of activeSessions) {
      if (!session.user) {
        orphanIds.push(session._id);
        continue;
      }
      activeUserIds.add(session.user._id.toString());
    }

    if (orphanIds.length > 0) {
      await Session.deleteMany({ _id: { $in: orphanIds } });
    }

    return res.status(200).json({
      data: {
        totalUsers,
        adminCount,
        activeUsersCount: activeUserIds.size,
        activeSessionsCount: activeSessions.length - orphanIds.length,
      },
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/admin/sessions - List all active logged-in sessions
const getActiveSessions = async (req, res, next) => {
  try {
    const sessions = await Session.find(getActiveSessionFilter())
      .select("-tokenHash")
      .populate("user", "name email age role createdAt")
      .sort({ createdAt: -1 });

    const orphanIds = [];
    const activeUserIds = new Set();
    const data = [];

    for (const session of sessions) {
      if (!session.user) {
        orphanIds.push(session._id);
        continue;
      }

      activeUserIds.add(session.user._id.toString());
      data.push({
        id: session._id,
        user: session.user,
        createdAt: session.createdAt,
        expiresAt: session.expiresAt,
        userAgent: session.userAgent || "",
        ipAddress: session.ipAddress || "",
        isCurrent: session._id.equals(req.session._id),
      });
    }

    if (orphanIds.length > 0) {
      await Session.deleteMany({ _id: { $in: orphanIds } });
    }

    return res.status(200).json({
      count: data.length,
      activeUsersCount: activeUserIds.size,
      data,
    });
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/admin/sessions/:sessionId - End a specific user session
const revokeSession = async (req, res, next) => {
  try {
    const session = await Session.findByIdAndDelete(req.params.sessionId);

    if (!session) {
      return res.status(404).json({ message: "Active session not found" });
    }

    return res.status(200).json({
      message: "Session ended successfully",
      data: {
        sessionId: session._id,
        userId: session.user,
        revokedSelf: session._id.equals(req.session._id),
      },
    });
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/admin/users/:userId/sessions - End all active sessions for a user
const revokeUserSessions = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.userId).select("_id name email");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const result = await Session.deleteMany({ user: user._id });
    const revokedSelf = user._id.equals(req.user._id);

    return res.status(200).json({
      message:
        result.deletedCount > 0
          ? `Ended ${result.deletedCount} active session(s) for ${user.name}`
          : `${user.name} has no active sessions`,
      deletedCount: result.deletedCount,
      revokedSelf,
    });
  } catch (error) {
    return next(error);
  }
};

// GET /api/admin/users - List all users with active session counts
const getUsersWithSessions = async (req, res, next) => {
  try {
    const [users, sessionCounts] = await Promise.all([
      User.find().sort({ createdAt: -1 }).lean(),
      Session.aggregate([
        { $match: getActiveSessionFilter() },
        { $group: { _id: "$user", count: { $sum: 1 } } },
      ]),
    ]);

    const countByUserId = new Map(
      sessionCounts.map((entry) => [entry._id.toString(), entry.count])
    );

    const data = users.map((user) => {
      const activeSessions = countByUserId.get(user._id.toString()) || 0;
      const { password: _password, ...safeUser } = user;
      return {
        ...safeUser,
        role: safeUser.role || "user",
        activeSessions,
        isOnline: activeSessions > 0,
      };
    });

    return res.status(200).json({
      count: data.length,
      data,
    });
  } catch (error) {
    return next(error);
  }
};

// PATCH /api/admin/users/:id/role - Promote or demote a user role
const updateUserRole = async (req, res, next) => {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ message: "Request body must be a JSON object" });
    }

    const { role } = req.body;
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({
        message: "Role must be either 'user' or 'admin'",
      });
    }

    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (user._id.equals(req.user._id) && role !== "admin") {
      return res.status(400).json({
        message: "You cannot remove your own admin role",
      });
    }

    user.role = role;
    await user.save();

    return res.status(200).json({
      message: `Updated ${user.name}'s role to ${role}`,
      data: user,
    });
  } catch (error) {
    return next(error);
  }
};

// DELETE /api/admin/users/:id - Delete a user and end all their sessions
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
      message: `Deleted user ${user.name}`,
      data: user,
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getOverview,
  getActiveSessions,
  revokeSession,
  revokeUserSessions,
  getUsersWithSessions,
  updateUserRole,
  deleteUser,
};
