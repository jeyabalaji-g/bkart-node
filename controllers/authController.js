const authService = require("../services/authService");

const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        const response = await authService.login(email, password);

        if (response === null) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        if (response === false) {
            return res.status(401).json({
                success: false,
                message: "Invalid Password"
            });
        }

        if (response?.inactive) {
            return res.status(403).json({ success: false, message: "This account is inactive. Contact an administrator." });
        }

        return res.json({
            success: true,
            message: "Login Success",
            token: response.token,
            user: response.user
        });
    } catch (err) {
        res.status(500).json({
            success: false,
            message: err.message
        });
    }
};

const logout = async (req, res) => {
    return res.status(200).json({
        success: true,
        message: "Logged out successfully"
    });
};

const getCurrentUser = async (req, res) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
        }

        return res.status(200).json({
            success: true,
            user: req.user
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
};

module.exports = {
    login,
    logout,
    getCurrentUser
};
