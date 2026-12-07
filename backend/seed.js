require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./src/models/User");
const Student = require("./src/models/Student");

const seedDatabase = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        await User.deleteMany({
            email: { $in: ["admin@school.com", "teacher@school.com", "parent@school.com"] },
        });

        const hashedPassword = await bcrypt.hash("Password@123", 10);

        const [admin, teacher, parent] = await User.create([
            {
                name: "Principal Admin",
                email: "admin@school.com",
                password: hashedPassword,
                role: "admin",
            },
            {
                name: "Anita Sharma",
                email: "teacher@school.com",
                password: hashedPassword,
                role: "teacher",
                assignedClasses: ["10-A"],
            },
            {
                name: "Rajesh Verma",
                email: "parent@school.com",
                password: hashedPassword,
                role: "parent",
            },
        ]);

        await Student.findOneAndUpdate(
            { rollNumber: "10A-01" },
            {
                rollNumber: "10A-01",
                name: "Aarav Verma",
                className: "10",
                section: "A",
                parentIds: [parent._id],
                createdBy: admin._id,
                updatedBy: admin._id,
            },
            { upsert: true, new: true }
        );

        console.log("Seed complete! Test credentials created.");
        process.exit(0);
    } catch (error) {
        console.error("Seed error:", error.message);
        process.exit(1);
    }
};

seedDatabase();