const jwt = require("jsonwebtoken");
const db = require("../config/db");

const authMiddleware = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ success: false, message: "Token Missing" });

    const token = authHeader.split(" ")[1];
    if (!token) return res.status(401).json({ success: false, message: "Invalid Token" });

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    try {
        const [rows] = await db.promise().query("SELECT u.status FROM users u WHERE u.id = ? LIMIT 1", [decoded.id]);
        if (!rows.length || String(rows[0].status || "active").toLowerCase() !== "active") {
            return res.status(401).json({ success: false, message: "This account is inactive or no longer exists." });
        }
        req.user = decoded;
        return next();
    } catch (error) {
        return next(error);
    }
};

module.exports = authMiddleware;
