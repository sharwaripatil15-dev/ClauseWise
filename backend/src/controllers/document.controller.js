const Document = require("../models/Document");
const ChatMessage = require("../models/ChatMessage");
const {
  analyzeDocument,
  generateFlashcards,
  simulateScenario,
  generateCounterOffer,
  rescoreDocument: rescoreViaAi,
  deleteDocumentGraph,
} = require("../services/aiService");

// POST /api/documents
const createDocument = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No file uploaded" });
    }

    const fileName = req.file.originalname;
    const mime = (req.file.mimetype || "").toLowerCase();
    const lowerName = (fileName || "").toLowerCase();
    const fileType =
      mime.includes("pdf") || lowerName.endsWith(".pdf") ? "pdf"
      : mime.includes("image") || /\.(png|jpe?g|webp|gif|bmp)$/i.test(lowerName) ? "image"
      : mime.includes("text") || /\.(txt|md|csv|rtf)$/i.test(lowerName) ? "txt"
      : "docx";
    const persona = req.body.persona || req.user.persona || undefined;
    const clientExtractedText = typeof req.body.extractedText === "string" ? req.body.extractedText : "";

    const document = await Document.create({
      userId: req.user._id,
      fileName,
      fileType,
      status: "processing",
    });

    let analysisResult;
    try {
      analysisResult = await analyzeDocument(
        req.file.buffer,
        fileType,
        fileName,
        document._id.toString(),
        persona,
        clientExtractedText
      );
    } catch (analysisErr) {
      await document.deleteOne().catch(() => {});
      throw analysisErr;
    }
    const flashcardsResult = await generateFlashcards(analysisResult);

    document.analysisResult = { ...analysisResult, ...flashcardsResult };
    document.status = "analyzed";
    await document.save();

    res.status(201).json({ success: true, document });
  } catch (err) {
    next(err);
  }
};

const getDocuments = async (req, res, next) => {
  try {
    const documents = await Document.find({ userId: req.user._id })
      .select("fileName status createdAt fileType analysisResult.riskScore.overall analysisResult.documentType analysisResult.summary")
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, documents });
  } catch (err) {
    next(err);
  }
};

const getDocumentById = async (req, res, next) => {
  try {
    const document = await Document.findById(req.params.id);

    if (!document) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    if (document.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Not authorized to view this document" });
    }

    res.status(200).json({ success: true, document });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/documents/:id
const deleteDocument = async (req, res, next) => {
  try {
    const document = await Document.findById(req.params.id);

    if (!document) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    if (document.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Not authorized to delete this document" });
    }

    await document.deleteOne();
    await ChatMessage.deleteMany({ documentId: document._id });
    await deleteDocumentGraph(document._id.toString());

    res.status(200).json({ success: true, message: "Document deleted" });
  } catch (err) {
    next(err);
  }
};

// POST /api/documents/:id/scenario
const simulateDocumentScenario = async (req, res, next) => {
  try {
    const document = await Document.findById(req.params.id);

    if (!document) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    if (document.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Not authorized to access this document" });
    }

    const { question, persona } = req.body;
    if (!question) {
      return res.status(400).json({ success: false, message: "Scenario question is required" });
    }

    const simulation = await simulateScenario(
      document.analysisResult,
      question,
      document._id.toString(),
      persona || req.user.persona
    );

    res.status(200).json({ success: true, simulation });
  } catch (err) {
    next(err);
  }
};

// POST /api/documents/:id/counter-offer
const generateClauseCounterOffer = async (req, res, next) => {
  try {
    const document = await Document.findById(req.params.id);

    if (!document) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    if (document.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Not authorized to access this document" });
    }

    const { clause, tone } = req.body;
    if (!clause) {
      return res.status(400).json({ success: false, message: "Clause data is required" });
    }

    const counterOffer = await generateCounterOffer(
      clause,
      tone || "collaborative",
      document.analysisResult
    );

    res.status(200).json({ success: true, counterOffer });
  } catch (err) {
    next(err);
  }
};

// POST /api/documents/:id/rescore
const rescoreDocument = async (req, res, next) => {
  try {
    const document = await Document.findById(req.params.id);

    if (!document) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    if (document.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Not authorized to access this document" });
    }

    const { mitigatedIndices = [], persona } = req.body;
    const clauses = document.analysisResult?.clauses || [];
    const result = await rescoreViaAi(
      document._id.toString(),
      clauses,
      mitigatedIndices,
      persona || document.analysisResult?.persona || req.user.persona
    );

    res.status(200).json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createDocument,
  getDocuments,
  getDocumentById,
  deleteDocument,
  simulateDocumentScenario,
  generateClauseCounterOffer,
  rescoreDocument,
};