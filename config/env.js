require("dotenv").config();

const env = {
    PORT: process.env.PORT || 5000,
    DB_HOST: process.env.DB_HOST || "localhost",
    DB_PORT: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 3306,
    DB_USER: process.env.DB_USER || "root",
    DB_PASSWORD: process.env.DB_PASSWORD || "",
    DB_NAME: process.env.DB_NAME || "bkart_ehr",
    JWT_SECRET: process.env.JWT_SECRET || "bkart-development-secret-change-me",
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "1d",
    CLIENT_URL: process.env.CLIENT_URL || "http://localhost:5173",
    NODE_ENV: process.env.NODE_ENV || "development"
};

module.exports = env;
