const express = require("express");
const router = express.Router({ mergeParams: true });
const verifyToken = require("../middleware/auth.middleware");
const { getChatHistory, sendMessage } = require("../controllers/chat.controller");

router.get("/", verifyToken, getChatHistory);
router.post("/", verifyToken, sendMessage);

module.exports = router;
