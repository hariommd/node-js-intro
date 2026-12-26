const mongoose = require("mongoose");

const ragChunkSchema = new mongoose.Schema(
  {
    document: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "RagDocument",
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    chunkIndex: {
      type: Number,
      required: true,
      min: 0,
    },
    pageStart: {
      type: Number,
      required: true,
      min: 1,
    },
    pageEnd: {
      type: Number,
      required: true,
      min: 1,
    },
    content: {
      type: String,
      required: true,
    },
    embedding: {
      type: [Number],
      default: undefined,
    },
  },
  {
    timestamps: false,
  }
);

ragChunkSchema.index({ document: 1, chunkIndex: 1 }, { unique: true });
ragChunkSchema.index({ owner: 1, document: 1 });

module.exports = mongoose.model("RagChunk", ragChunkSchema);
