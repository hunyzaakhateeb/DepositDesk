const mongoose = require("mongoose");

const propertySchema = new mongoose.Schema({
    landlord: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    name: {
        type: String,
        required: true
    },
    address: {
        type: String,
        required: true
    },
    type: {
        type: String,
        enum: ["Apartment", "House", "Villa", "Other"],
        required: true
    },
    bedrooms: {
        type: Number,
        min: 0
    },
    monthlyRent: {
        type: Number,
        required: true,
        min: 0
    },
    description: String,
    image: String,
    status: {
        type: String,
        enum: ["Available", "Occupied"],
        default: "Available"
    }
}, { timestamps: true });

module.exports = mongoose.model("Property", propertySchema);