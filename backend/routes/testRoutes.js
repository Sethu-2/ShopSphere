
const express = require("express");
const router = express.Router();

const testController = require("../controllers/testController");

// GET test route
router.get("/", testController);

module.exports = router;
