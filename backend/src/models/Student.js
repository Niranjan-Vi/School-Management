const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema(
    {
        rollNumber: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },
        name: {
            type: String,
            required: true,
            trim: true,
        },
        className: {
            type: String,
            required: true,
            trim: true,
        },
        section: {
            type: String,
            required: true,
            trim: true,
        },
        parentPhone: {
            type: String,
            trim: true,
            default: "",
        },
        profilePic: {
            type: String,
            trim: true,
            default: "",
        },
        dateOfBirth: {
            type: Date,
        },
        parentIds: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model("Student", studentSchema);