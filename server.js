require("dotenv").config();
const express = require("express");
const cors = require("cors");

const app = express();

// Database Connection
const db = require("./config/db");

// Import Route Handlers
const authRoutes = require("./routes/authRoutes");
const patientRoutes = require("./routes/patientRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const billingRoutes = require("./routes/billingRoutes");
const reportRoutes = require("./routes/reportRoutes");
const settingsRoutes = require("./routes/settingsRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const providerRoutes = require("./routes/providerRoutes");
const patientRecordRoutes = require("./routes/patientRecordRoutes");

// Middleware Handlers
const errorMiddleware = require("./middleware/errorMiddleware");
const notFoundMiddleware = require("./middleware/notFoundMiddleware");

// Global Express Middleware
const allowedOrigins = [
    process.env.CLIENT_URL || "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:3000",
    "http://127.0.0.1:5173"
];

app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps, curl, or Postman)
        if (!origin || allowedOrigins.indexOf(origin) !== -1 || process.env.NODE_ENV === "development") {
            callback(null, true);
        } else {
            callback(new Error("CORS policy violation"));
        }
    },
    credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health & Root Status
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "BKart EHR Backend API Running",
        version: "2.0.0",
        environment: process.env.NODE_ENV || "development"
    });
});

app.get("/api/health", (req, res) => {
    res.json({
        success: true,
        status: "UP",
        timestamp: new Date().toISOString()
    });
});

// API Routes Mounting
app.use("/api/auth", authRoutes);
app.use("/api/patients", patientRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/billing", billingRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/providers", providerRoutes);
app.use("/api/patient-records", patientRecordRoutes);

// Error and 404 Handlers
app.use(notFoundMiddleware);
app.use(errorMiddleware);

// Server Startup
const PORT = process.env.PORT || 5000;

if (require.main === module) {
    const server = app.listen(PORT, () => {
        console.log(`==========================================`);
        console.log(`EHR Backend Server running on port ${PORT}`);
        console.log(`API URL: http://localhost:${PORT}/api`);
        console.log(`==========================================`);
    });

    // Check Database Pool Connection
    db.getConnection((err, connection) => {
        if (err) {
            console.error("❌ MySQL Database Connection Failed:");
            console.error(err.message);
        } else {
            console.log("✓ MySQL Database Connected Successfully (bkart_ehr)");
            connection.release();
        }
    });

    // Graceful Shutdown
    process.on("SIGINT", () => {
        console.log("Shutting down server...");
        server.close(() => {
            db.end();
            process.exit(0);
        });
    });
}

module.exports = app;
