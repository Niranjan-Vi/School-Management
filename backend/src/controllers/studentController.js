const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const Student = require("../models/Student");
const User = require("../models/User");

/**
 * Resolves an array of parent emails or MongoDB ObjectIds into valid parent User ObjectIds.
 * Throws a descriptive Error if an entry is neither a valid ObjectId nor a matching parent email.
 */
const resolveParentIds = async (rawParents) => {
    if (!Array.isArray(rawParents)) return [];

    const tokens = rawParents
        .map((item) => String(item || "").trim())
        .filter(Boolean);

    if (tokens.length === 0) return [];

    const resolvedIds = new Set();

    for (const token of tokens) {
        if (mongoose.Types.ObjectId.isValid(token)) {
            const parentUser = await User.findOne({ _id: token, role: "parent" }).select("_id");
            if (!parentUser) {
                throw new Error(`No parent account found with ID: ${token}`);
            }
            resolvedIds.add(parentUser._id.toString());
        } else if (token.includes("@")) {
            const parentUser = await User.findOne({
                email: token.toLowerCase(),
                role: "parent",
            }).select("_id");
            if (!parentUser) {
                throw new Error(`No parent account found with email: ${token}`);
            }
            resolvedIds.add(parentUser._id.toString());
        } else {
            throw new Error(
                `Invalid parent value "${token}". Enter a valid parent email or 24-character MongoDB ID.`
            );
        }
    }

    return Array.from(resolvedIds);
};

// GET /api/students
const getStudents = async (req, res) => {
    try {
        if (req.user.role === "parent") {
            const children = await Student.find({ parentIds: req.user._id }).sort({ name: 1 });
            return res.json(children);
        }

        const students = await Student.find()
            .populate("parentIds", "name email phone plainPassword role")
            .sort({ className: 1, section: 1, rollNumber: 1 });

        return res.json(students);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// POST /api/students (Admin, Teacher)
const createStudent = async (req, res) => {
    try {
        const {
            rollNumber,
            name,
            className,
            section,
            parentPhone,
            profilePic,
            parentEmail,
            parentPassword,
            dateOfBirth,
            parentIds,
            parentInputs,
        } = req.body;

        const normalizedEmail = String(parentEmail || "").trim().toLowerCase();
        const rawPassword = String(parentPassword || "");

        let resolvedParents = [];

        if (normalizedEmail || rawPassword) {
            if (!normalizedEmail || !normalizedEmail.includes("@")) {
                return res.status(400).json({ message: "Valid Parent Email ID is required." });
            }
            if (rawPassword.length < 6) {
                return res.status(400).json({
                    message: "Parent Password is required and must be at least 6 characters.",
                });
            }

            const existingUser = await User.findOne({ email: normalizedEmail });
            if (existingUser) {
                return res.status(409).json({
                    message:
                        "This Parent Email ID is already in use. Each student must have a unique parent email and password.",
                });
            }

            const hashedPassword = await bcrypt.hash(rawPassword, 10);
            const createdParent = await User.create({
                name: `${String(name || "Student").trim()} Parent`,
                email: normalizedEmail,
                password: hashedPassword,
                plainPassword: rawPassword,
                role: "parent",
                phone: parentPhone ? String(parentPhone).trim() : "",
                isActive: true,
            });

            resolvedParents = [createdParent._id];
        } else {
            const sourceParents = parentIds !== undefined ? parentIds : parentInputs;
            resolvedParents = await resolveParentIds(sourceParents);
        }

        const student = await Student.create({
            rollNumber: rollNumber?.trim(),
            name: name?.trim(),
            className: className?.trim(),
            section: section?.trim(),
            parentPhone: parentPhone ? String(parentPhone).trim() : "",
            profilePic: profilePic ? String(profilePic).trim() : "",
            dateOfBirth: dateOfBirth || undefined,
            parentIds: resolvedParents,
            createdBy: req.user._id,
            updatedBy: req.user._id,
        });

        const populated = await Student.findById(student._id).populate(
            "parentIds",
            "name email phone plainPassword role"
        );

        return res.status(201).json(populated);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: "A student with that roll number already exists" });
        }
        return res.status(400).json({ message: error.message });
    }
};

// PUT /api/students/:id (Admin, Teacher)
const updateStudent = async (req, res) => {
    try {
        const { parentPassword, ...restBody } = req.body;
        const updates = { ...restBody, updatedBy: req.user._id };
        const sourceParents =
            updates.parentIds !== undefined ? updates.parentIds : updates.parentInputs;

        if (sourceParents !== undefined) {
            updates.parentIds = await resolveParentIds(sourceParents);
            delete updates.parentInputs;
        }
        if (updates.parentPhone !== undefined) {
            updates.parentPhone = String(updates.parentPhone).trim();
        }
        if (updates.profilePic !== undefined) {
            updates.profilePic = String(updates.profilePic).trim();
        }

        const updated = await Student.findByIdAndUpdate(req.params.id, updates, {
            returnDocument: "after",
            runValidators: true,
        }).populate("parentIds", "name email phone plainPassword role");

        if (!updated) {
            return res.status(404).json({ message: "Student not found" });
        }

        if (parentPassword !== undefined && String(parentPassword).trim() !== "") {
            const trimmedPassword = String(parentPassword);
            if (trimmedPassword.length < 6) {
                return res
                    .status(400)
                    .json({ message: "New parent password must be at least 6 characters." });
            }
            const targetParentId =
                Array.isArray(updated.parentIds) && updated.parentIds.length > 0
                    ? updated.parentIds[0]._id || updated.parentIds[0]
                    : null;

            if (!targetParentId) {
                return res
                    .status(400)
                    .json({ message: "No linked parent account found to update password for." });
            }

            const hashedPassword = await bcrypt.hash(trimmedPassword, 10);
            await User.findByIdAndUpdate(
                targetParentId,
                { password: hashedPassword, plainPassword: trimmedPassword },
                { runValidators: true }
            );
        }

        const finalStudent = await Student.findById(updated._id).populate(
            "parentIds",
            "name email phone plainPassword role"
        );

        return res.json(finalStudent);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: "A student with that roll number already exists" });
        }
        return res.status(400).json({ message: error.message });
    }
};

// PUT /api/students/:id/parent-password (Admin, Teacher)
const updateParentPassword = async (req, res) => {
    try {
        const { parentId, newPassword } = req.body;
        const trimmedPassword = String(newPassword || "");

        if (trimmedPassword.length < 6) {
            return res
                .status(400)
                .json({ message: "New password must be at least 6 characters." });
        }

        const student = await Student.findById(req.params.id);
        if (!student) {
            return res.status(404).json({ message: "Student not found" });
        }

        const targetParentId =
            parentId || (Array.isArray(student.parentIds) && student.parentIds[0]);

        if (!targetParentId) {
            return res
                .status(400)
                .json({ message: "No linked parent account found for this student." });
        }

        const isLinked = (student.parentIds || []).some(
            (id) => id.toString() === String(targetParentId)
        );
        if (!isLinked) {
            return res
                .status(400)
                .json({ message: "Parent is not linked to this student." });
        }

        const hashedPassword = await bcrypt.hash(trimmedPassword, 10);
        const updatedParent = await User.findByIdAndUpdate(
            targetParentId,
            { password: hashedPassword, plainPassword: trimmedPassword },
            { returnDocument: "after", runValidators: true }
        ).select("name email phone plainPassword role");

        if (!updatedParent) {
            return res.status(404).json({ message: "Parent user not found" });
        }

        const populatedStudent = await Student.findById(student._id).populate(
            "parentIds",
            "name email phone plainPassword role"
        );

        return res.json({
            message: `Updated password for ${updatedParent.email}`,
            student: populatedStudent,
        });
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }
};

// DELETE /api/students/:id (Admin, Teacher)
const deleteStudent = async (req, res) => {
    try {
        const deleted = await Student.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return res.status(404).json({ message: "Student not found" });
        }
        return res.json({ message: "Student deleted successfully" });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getStudents,
    createStudent,
    updateStudent,
    updateParentPassword,
    deleteStudent,
};