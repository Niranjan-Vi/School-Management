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
            if (req.query.studentId) {
                const requested = String(req.query.studentId);
                const allowed = childIds.some((id) => id.toString() === requested);
                if (!allowed) {
                    return res.json([]);
                }
                filter.studentId = requested;
            }
        } else if (req.query.studentId) {
            filter.studentId = req.query.studentId;
        }

        const records = await Mark.find(filter)
            .populate("studentId", "name rollNumber className section")
            .sort({ createdAt: -1 });

        return res.json(records);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// POST /api/marks (Admin, Teacher)
const upsertMarks = async (req, res) => {
    try {
        const { studentId, examType, subject, marksObtained, maxMarks } = req.body;

        const normalizedExam = String(examType || "").trim();
        const normalizedSubject = String(subject || "").trim();

        if (!studentId || !normalizedExam || !normalizedSubject) {
            return res
                .status(400)
                .json({ message: "Student, exam type, and subject are required" });
        }

        const obtained = Number(marksObtained);
        const maximum = Number(maxMarks) || 100;

        if (Number.isNaN(obtained) || obtained < 0 || obtained > maximum) {
            return res.status(400).json({
                message: `Marks obtained must be between 0 and ${maximum}`,
            });
        }

        const record = await Mark.findOneAndUpdate(
            {
                studentId,
                examType: normalizedExam,
                subject: normalizedSubject,
            },
            {
                studentId,
                examType: normalizedExam,
                subject: normalizedSubject,
                marksObtained: obtained,
                maxMarks: maximum,
                enteredBy: req.user._id,
            },
            { returnDocument: "after", upsert: true, runValidators: true }
        );

        return res.status(201).json(record);
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }
};

// DELETE /api/marks/:id (Admin, Teacher)
const deleteMarks = async (req, res) => {
    try {
        const deleted = await Mark.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return res.status(404).json({ message: "Marks record not found" });
        }
        return res.json({ message: "Marks record deleted" });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

module.exports = { getMarks, upsertMarks, deleteMarks };