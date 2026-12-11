const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const app = express();

app.disable("x-powered-by");

const allowedOrigins = (
    process.env.CLIENT_URL || "http://localhost:5173"
).split(",").map(origin => origin.trim());

app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        callback(Object.assign(
            new Error("Origin not allowed by CORS"),
            { status: 403 }
        ));
    }
}));

app.use(express.json({ limit: "100kb" }));

app.get("/", (req, res) => {
    res.json({
        message: "DepositDesk API is running",
        database: mongoose.connection.readyState === 1
            ? "Connected"
            : "Disconnected"
    });
});

// Render health check
app.get("/api/health", (req, res) => {
    const connected = mongoose.connection.readyState === 1;

    res.status(connected ? 200 : 503).json({
        status: connected ? "healthy" : "unhealthy",
        database: connected ? "connected" : "disconnected",
        uptime: process.uptime()
    });
});

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/properties", require("./routes/propertyRoutes"));
app.use("/api/tenants", require("./routes/tenantRoutes"));
app.use("/api/dashboard", require("./routes/dashboardRoutes"));
app.use("/api/inspections", require("./routes/inspectionRoutes"));
app.use("/api/deposits", require("./routes/depositRoutes"));

app.use((req, res) => {
    res.status(404).json({
        message: "Endpoint not found"
    });
});

app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);

    if (err.code === 11000) {
        const message = err.keyPattern?.email
            ? "Email already registered"
            : "This record already exists";

        return res.status(409).json({ message });
    }

    if (err.name === "VersionError") {
        return res.status(409).json({
            message: "This record changed. Reload it and try again."
        });
    }

    if (
        err.name === "ValidationError" ||
        err.name === "CastError" ||
        err.name === "MulterError"
    ) {
        return res.status(400).json({
            message: err.message
        });
    }

    if (err.status >= 400 && err.status < 500) {
        return res.status(err.status).json({
            message: err.type === "entity.parse.failed"
                ? "Invalid JSON request"
                : err.message
        });
    }

    console.error(err.name, err.code ?? "");

    res.status(500).json({
        message: "The server could not complete this request"
    });
});

module.exports = app;