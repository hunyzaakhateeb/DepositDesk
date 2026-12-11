const mongoose = require("mongoose");

const inspectionSchema = new mongoose.Schema({
    tenancy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Tenancy",
        required: true
    },
    type: {
        type: String,
        enum: ["Move-in", "Move-out"],
        required: true
    },
    rooms: [{
        roomName: {
            type: String,
            required: true
        },
        condition: {
            type: String,
            enum: ["Excellent", "Good", "Fair", "Damaged"],
            required: true
        },
        description: String,
        photos: [String]
    }],
    notes: String,
    reviewNote: String,
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    status: {
        type: String,
        enum: ["Pending", "Approved", "Disputed"],
        default: "Pending"
    }
}, { timestamps: true, optimisticConcurrency: true });

module.exports = mongoose.model("Inspection", inspectionSchema);
