const mongoose = require("mongoose");

const depositSchema = new mongoose.Schema({
    tenancy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Tenancy",
        required: true,
        unique: true
    },
    amount: {
        type: Number,
        required: true,
        min: 0
    },
    deductions: [{
        reason: {
            type: String,
            required: true
        },
        amount: {
            type: Number,
            required: true,
            min: 0
        },
        evidence: [String],
        reviewNote: String,
        status: {
            type: String,
            enum: ["Pending", "Accepted", "Disputed"],
            default: "Pending"
        }
    }],
    refundStatus: {
        type: String,
        enum: ["Pending", "Processing", "Refunded"],
        default: "Pending"
    },
    refundDate: Date,
    paymentReference: String
}, {
    timestamps: true,
    optimisticConcurrency: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

depositSchema.virtual("totalDeductions").get(function () {
    return this.deductions
        .filter(d => d.status === "Accepted")
        .reduce((total, d) => total + Math.round(d.amount * 100), 0) / 100;
});

depositSchema.virtual("refundAmount").get(function () {
    return (Math.round(this.amount * 100) - Math.round(this.totalDeductions * 100)) / 100;
});

module.exports = mongoose.model("Deposit", depositSchema);
