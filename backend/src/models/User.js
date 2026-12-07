const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            required: true,
            select: false,
        },
        plainPassword: {
            type: String,
            default: "",
        },
        role: {
            type: String,
            enum: ["admin", "teacher", "parent"],
            default: "parent",
        },
        phone: {
            type: String,
            trim: true,
            default: "",
        },
        profilePic: {
            type: String,
            trim: true,
            default: "",
        },
        teachingSubjects: {
            type: [String],
            default: [],
        },
        assignedClasses: {
            type: [String],
            default: [],
        },
        isActive: {
            type: Boolean,
            default: true,
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);