const express = require("express");
const {
  getOverview,
  getActiveSessions,
  revokeSession,
  revokeUserSessions,
  getUsersWithSessions,
  updateUserRole,
  deleteUser,
} = require("../controllers/admin.controller");
const { requireAuth, requireRole } = require("../middleware/auth.middleware");

const router = express.Router();

// Every route under /api/admin/* requires an authenticated admin session
router.use(requireAuth, requireRole("admin"));

router.get("/overview", getOverview);
router.get("/users", getUsersWithSessions);
router.patch("/users/:id/role", updateUserRole);
router.delete("/users/:id", deleteUser);
router.get("/sessions", getActiveSessions);
router.delete("/sessions/:sessionId", revokeSession);
router.delete("/users/:userId/sessions", revokeUserSessions);

module.exports = router;
