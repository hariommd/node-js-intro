const express = require("express");
const multer = require("multer");
const { requireAuth } = require("../middleware/auth.middleware");
const { MAX_PDF_BYTES } = require("../services/pdf-rag.service");
const {
  getRagStatus,
  listDocuments,
  uploadDocument,
  downloadDocumentFile,
  deleteDocument,
  askQuestion,
} = require("../controllers/rag.controller");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_BYTES,
    files: 1,
  },
});

router.use(requireAuth);

router.get("/status", getRagStatus);
router.get("/documents", listDocuments);
router.post("/documents", upload.single("file"), uploadDocument);
router.get("/documents/:id/file", downloadDocumentFile);
router.delete("/documents/:id", deleteDocument);
router.post("/ask", askQuestion);

module.exports = router;
