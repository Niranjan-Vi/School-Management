const Attendance = require("../models/Attendance");
const Student = require("../models/Student");

const getParentChildIds = async (parentUserId) => {
    const children = await Student.find({ parentIds: parentUserId }).select("_id");
    return children.map((c) => c._id);
};

// GET /api/attendance
const getAttendance = async (req, res) => {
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

        if (req.query.date) {
            const start = new Date(req.query.date);
            if (!Number.isNaN(start.getTime())) {
                start.setUTCHours(0, 0, 0, 0);
                const end = new Date(start);
                end.setUTCDate(end.getUTCDate() + 1);
                filter.date = { $gte: start, $lt: end };
            }
        }

        const records = await Attendance.find(filter)
            .populate("studentId", "name rollNumber className section")
            .sort({ date: -1 });

        return res.json(records);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// POST /api/attendance (Admin, Teacher)
const upsertAttendance = async (req, res) => {
    try {
        const { studentId, date, status, remarks } = req.body;

        if (!studentId || !date) {
            return res.status(400).json({ message: "Student and date are required" });
        }

        const normalizedStatus = String(status || "present").trim().toLowerCase();
        if (!["present", "absent", "late"].includes(normalizedStatus)) {
            return res
                .status(400)
                .json({ message: "Status must be present, absent, or late" });
        }

        const parsedDate = new Date(date);
        if (Number.isNaN(parsedDate.getTime())) {
            return res.status(400).json({ message: "Invalid attendance date" });
        }
        parsedDate.setUTCHours(0, 0, 0, 0);

        const record = await Attendance.findOneAndUpdate(
            { studentId, date: parsedDate },
            {
                studentId,
                date: parsedDate,
                status: normalizedStatus,
                remarks: remarks ? String(remarks).trim() : "",
                markedBy: req.user._id,
            },
            { returnDocument: "after", upsert: true, runValidators: true }
        );

        return res.status(201).json(record);
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }
};

module.exports = { getAttendance, upsertAttendance };