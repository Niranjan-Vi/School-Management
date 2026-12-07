const bcrypt = require("bcryptjs");
const User = require("../models/User");

const parseSubjects = (input) => {
    if (Array.isArray(input)) {
        return input.map((s) => String(s || "").trim()).filter(Boolean);
    }
    if (typeof input === "string") {
        return input
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
    }
    return [];
};

// GET /api/users (Admin, Teacher)
const getUsers = async (req, res) => {
    try {
        const filter = {};
        if (req.query.role) {
            filter.role = String(req.query.role).trim().toLowerCase();
        }

        const users = await User.find(filter)
            .select("-password")
            .sort({ name: 1 });

        return res.json(users);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

// POST /api/users (Admin - Add Teacher or User)
const createUser = async (req, res) => {
    try {
        const {
            name,
            email,
            phone,
            password,
            role,
            teachingSubjects,
            profilePic,
            assignedClasses,
        } = req.body;

        const cleanName = String(name || "").trim();
        const cleanEmail = String(email || "").trim().toLowerCase();
        const cleanPhone = String(phone || "").trim();
        const rawPassword = String(password || "");
        const targetRole = ["admin", "teacher", "parent"].includes(
            String(role || "").toLowerCase()
        )
            ? String(role).toLowerCase()
            : "teacher";

        if (!cleanName) {
            return res.status(400).json({ message: "Teacher name is required." });
        }
        if (!cleanEmail || !cleanEmail.includes("@")) {
            return res.status(400).json({ message: "Valid email ID is required." });
        }
        if (!cleanPhone) {
            return res.status(400).json({ message: "Phone number is required." });
        }
        if (rawPassword.length < 6) {
            return res.status(400).json({
                message: "Password is required and must be at least 6 characters.",
            });
        }

        const existing = await User.findOne({ email: cleanEmail });
        if (existing) {
            return res.status(409).json({
                message: "A user with this email ID already exists.",
            });
        }

        const hashedPassword = await bcrypt.hash(rawPassword, 10);
        const subjectsList = parseSubjects(teachingSubjects);

        const created = await User.create({
            name: cleanName,
            email: cleanEmail,
            phone: cleanPhone,
            password: hashedPassword,
            plainPassword: rawPassword,
            role: targetRole,
            teachingSubjects: subjectsList,
            profilePic: profilePic ? String(profilePic).trim() : "",
            assignedClasses: Array.isArray(assignedClasses) ? assignedClasses : [],
            isActive: true,
        });

        const safeUser = await User.findById(created._id).select("-password");
        return res.status(201).json(safeUser);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: "Email ID is already registered." });
        }
        return res.status(400).json({ message: error.message });
    }
};

// PUT /api/users/me/profile-pic (Any authenticated user)
const updateMyProfilePic = async (req, res) => {
    try {
        const { profilePic } = req.body;
        const updated = await User.findByIdAndUpdate(
            req.user._id,
            { profilePic: profilePic ? String(profilePic).trim() : "" },
            { returnDocument: "after", runValidators: true }
        ).select("-password");

        if (!updated) {
            return res.status(404).json({ message: "User not found" });
        }

        return res.json(updated);
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }
};

// PUT /api/users/:id (Admin - Update Teacher/User including profilePic & password)
const updateUser = async (req, res) => {
    try {
        const { name, email, phone, profilePic, teachingSubjects, assignedClasses, isActive, password } =
            req.body;

        const updates = {};

        if (name !== undefined) {
            const cleanName = String(name).trim();
            if (!cleanName) {
                return res.status(400).json({ message: "Name cannot be empty." });
            }
            updates.name = cleanName;
        }

        if (email !== undefined) {
            const cleanEmail = String(email).trim().toLowerCase();
            if (!cleanEmail || !cleanEmail.includes("@")) {
                return res.status(400).json({ message: "Valid email ID is required." });
            }
            const duplicate = await User.findOne({
                email: cleanEmail,
                _id: { $ne: req.params.id },
            });
            if (duplicate) {
                return res.status(409).json({ message: "Email ID is already used by another account." });
            }
            updates.email = cleanEmail;
        }

        if (phone !== undefined) {
            updates.phone = String(phone).trim();
        }

        if (profilePic !== undefined) {
            updates.profilePic = String(profilePic).trim();
        }

        if (teachingSubjects !== undefined) {
            updates.teachingSubjects = parseSubjects(teachingSubjects);
        }

        if (assignedClasses !== undefined) {
            updates.assignedClasses = Array.isArray(assignedClasses) ? assignedClasses : [];
        }

        if (isActive !== undefined) {
            updates.isActive = Boolean(isActive);
        }

        if (password !== undefined && String(password).trim() !== "") {
            const rawPassword = String(password);
            if (rawPassword.length < 6) {
                return res
                    .status(400)
                    .json({ message: "New password must be at least 6 characters." });
            }
            updates.password = await bcrypt.hash(rawPassword, 10);
            updates.plainPassword = rawPassword;
        }

        const updated = await User.findByIdAndUpdate(req.params.id, updates, {
            returnDocument: "after",
            runValidators: true,
        }).select("-password");

        if (!updated) {
            return res.status(404).json({ message: "User not found" });
        }

        return res.json(updated);
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: "Email ID is already in use." });
        }
        return res.status(400).json({ message: error.message });
    }
};

module.exports = { getUsers, createUser, updateMyProfilePic, updateUser };