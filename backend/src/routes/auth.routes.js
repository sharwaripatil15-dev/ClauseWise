const express = require("express");
const router = express.Router();
const verifyToken = require("../middleware/auth.middleware");
const { getMe, updateMe } = require("../controllers/auth.controller");

router.get("/me", verifyToken, getMe);
router.patch("/me", verifyToken, updateMe);

module.exports = router;
