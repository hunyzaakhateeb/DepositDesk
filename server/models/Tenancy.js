const mongoose = require("mongoose");

const tenancySchema = new mongoose.Schema({
    property: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Property",
        required: true
    },
    tenant: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    startDate: {
        type: Date,
        required: true
    },
    endDate: Date,
    status: {
        type: String,
        enum: ["Active", "Completed"],
        default: "Active"
    }
}, { timestamps: true });

tenancySchema.index({ property: 1 }, { unique: true, partialFilterExpression: { status: "Active" } });

module.exports = mongoose.model("Tenancy", tenancySchema);
