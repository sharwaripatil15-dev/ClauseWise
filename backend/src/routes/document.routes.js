const express = require("express");
const multer = require("multer");
const router = express.Router();
const verifyToken = require("../middleware/auth.middleware");
const {
  createDocument,
  getDocuments,
  getDocumentById,
  deleteDocument,
  simulateDocumentScenario,
  generateClauseCounterOffer,
  rescoreDocument,
} = require("../controllers/document.controller");
const chatRoutes = require("./chat.routes");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
});

router.post("/", verifyToken, upload.single("file"), createDocument);
router.get("/", verifyToken, getDocuments);
router.get("/:id", verifyToken, getDocumentById);
router.delete("/:id", verifyToken, deleteDocument);
router.post("/:id/scenario", verifyToken, simulateDocumentScenario);
router.post("/:id/counter-offer", verifyToken, generateClauseCounterOffer);
router.post("/:id/rescore", verifyToken, rescoreDocument);
router.use("/:id/chat", chatRoutes);

module.exports = router;