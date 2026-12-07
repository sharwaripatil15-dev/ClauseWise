const ChatMessage = require("../models/ChatMessage");
const Document = require("../models/Document");
const { askQuestion } = require("../services/aiService");

// GET /api/documents/:id/chat
const getChatHistory = async (req, res, next) => {
  try {
    const messages = await ChatMessage.find({ documentId: req.params.id })
      .sort({ createdAt: 1 });

    res.status(200).json({ success: true, messages });
  } catch (err) {
    next(err);
  }
};

// POST /api/documents/:id/chat
const sendMessage = async (req, res, next) => {
  try {
    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ success: false, message: "message is required" });
    }

    const document = await Document.findById(req.params.id);
    if (!document) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }
    if (document.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    const recentHistory = await ChatMessage.find({ documentId: document._id })
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();
    recentHistory.reverse();

    await ChatMessage.create({
      documentId: document._id,
      userId: req.user._id,
      role: "user",
      message,
    });

    // documentId must be inside documentContext - it's what lets the AI
    // service traverse the graph built during /analyze instead of guessing.
    const documentContext = {
      ...(document.analysisResult || {}),
      documentId: document._id.toString(),
    };

    const persona = req.body.persona || document.analysisResult?.persona || req.user.persona;
    const aiResponse = await askQuestion(documentContext, message, persona, recentHistory);

    const assistantMsg = await ChatMessage.create({
      documentId: document._id,
      userId: req.user._id,
      role: "assistant",
      message: aiResponse.answer,
    });

    res.status(201).json({ success: true, message: assistantMsg });
  } catch (err) {
    next(err);
  }
};

module.exports = { getChatHistory, sendMessage };