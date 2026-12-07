const express = require("express");
const router = express.Router();
const {
    getStudents,
    createStudent,
    updateStudent,
    updateParentPassword,
    deleteStudent,
} = require("../controllers/studentController");
const { protect, authorize } = require("../middleware/authMiddleware");

router.get("/", protect, getStudents);
router.post("/", protect, authorize("admin", "teacher"), createStudent);
router.put("/:id", protect, authorize("admin", "teacher"), updateStudent);
router.put(
    "/:id/parent-password",
    protect,
    authorize("admin", "teacher"),
    updateParentPassword
);
router.delete("/:id", protect, authorize("admin", "teacher"), deleteStudent);

module.exports = router;