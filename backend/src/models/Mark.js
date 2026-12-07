const mongoose = require("mongoose");

const markSchema = new mongoose.Schema(
    {
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Student",
            required: true,
        },
        examType: {
            type: String,
            required: true,
            trim: true,
        },
        subject: {
            type: String,
            required: true,
            trim: true,
        },
        marksObtained: {
            type: Number,
            required: true,
            min: 0,
        },
        maxMarks: {
            type: Number,
            required: true,
            default: 100,
            min: 1,
        },
        enteredBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
    },
    { timestamps: true }
);

markSchema.index({ studentId: 1, examType: 1, subject: 1 }, { unique: true });

module.exports = mongoose.model("Mark", markSchema);