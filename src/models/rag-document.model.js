const mongoose = require("mongoose");

const ragDocumentSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    mimeType: {
      type: String,
      required: true,
      default: "application/pdf",
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 1,
      max: 1048575,
    },
    sha256: {
      type: String,
      required: true,
      index: true,
    },
    pageCount: {
      type: Number,
      required: true,
      min: 1,
    },
    chunkCount: {
      type: Number,
      required: true,
      min: 1,
    },
    charCount: {
      type: Number,
      required: true,
      min: 1,
    },
    storageBackend: {
      type: String,
      enum: ["mongodb"],
      default: "mongodb",
      required: true,
    },
    // Raw PDF buffer (< 1 MB) stored directly while S3 integration is deferred
    fileData: {
      type: Buffer,
      required: true,
      select: false,
    },
    retrievalMode: {
      type: String,
      enum: ["vector", "bm25"],
      default: "bm25",
      required: true,
    },
    embeddingProvider: {
      type: String,
      default: null,
    },
    embeddingModel: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.fileData;
        return ret;
      },
    },
  }
);

ragDocumentSchema.index({ owner: 1, createdAt: -1 });
ragDocumentSchema.index({ owner: 1, sha256: 1 }, { unique: true });

module.exports = mongoose.model("RagDocument", ragDocumentSchema);
