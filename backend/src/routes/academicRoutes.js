const express = require("express");
const {
    getAttendance,
    upsertAttendance,
    getMarks,
    upsertMark,
    deleteMark,
} = require("../controllers/academicController");
const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/roleMiddleware");

const router = express.Router();
router.use(protect);

router.get("/attendance", getAttendance);
router.post("/attendance", authorizeRoles("admin", "teacher"), upsertAttendance);

router.get("/marks", getMarks);
router.post("/marks", authorizeRoles("admin", "teacher"), upsertMark);
router.delete("/marks/:id", authorizeRoles("admin", "teacher"), deleteMark);

module.exports = router;