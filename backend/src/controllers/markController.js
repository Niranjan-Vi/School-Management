const Mark = require("../models/Mark");
const Student = require("../models/Student");

const getParentChildIds = async (parentUserId) => {
    const children = await Student.find({ parentIds: parentUserId }).select("_id");
    return children.map((c) => c._id);
};

// GET /api/marks
const getMarks = async (req, res) => {
    try {
        const filter = {};
        if (req.user.role === "parent") {
            const childIds = await getParentChildIds(req.user._id);
            filter.studentId = { $in: childIds };
        } else if (req.query.studentId) {
            filter.studentId = req.query.studentId;
        }

        const marks = await Mark.find(filter)
            .populate("studentId", "name rollNumber className section")
            .sort({ examType: 1, subject: 1 });

        return res.json(marks);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// POST /api/marks (Admin, Teacher)
const upsertMark = async (req, res) => {
    try {
        const { studentId, examType, subject, marksObtained, maxMarks, remarks } = req.body;

        const mark = await Mark.findOneAndUpdate(
            { studentId, examType, subject },
            { studentId, examType, subject, marksObtained, maxMarks, remarks, updatedBy: req.user._id },
            { returnDocument: "after", upsert: true, runValidators: true }
        );

        return res.status(201).json(mark);
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }
};

// DELETE /api/marks/:id (Admin, Teacher)
const deleteMark = async (req, res) => {
    try {
        const deleted = await Mark.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return res.status(404).json({ message: "Mark record not found" });
        }
        return res.json({ message: "Mark record deleted" });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

module.exports = { getMarks, upsertMark, deleteMark };