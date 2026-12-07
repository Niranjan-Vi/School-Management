const mongoose = require("mongoose");

const connectDB = async () => {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri) {
        throw new Error("MONGO_URI is not defined in .env");
    }

    await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10000,
        tls: true,
    });

    console.log("MongoDB connected successfully");
};

module.exports = connectDB;