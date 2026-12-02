const db = require("../config/db");
const bcrypt = require("bcrypt");
const { generateToken } = require("../utils/jwt");

const login = (email, password) => {

    return new Promise((resolve, reject) => {

        const sql = `
            SELECT
                id,
                name,
                email,
                password,
                role,
                status
            FROM users
            WHERE email = ?
        `;

        db.query(sql, [email], async (err, result) => {

            if (err) return reject(err);

            if (result.length === 0) {
                return resolve(null);
            }

            const user = result[0];

            if (String(user.status || "active").toLowerCase() !== "active") {
                return resolve({ inactive: true });
            }

            const validPassword = await bcrypt.compare(
                password,
                user.password
            );

            if (!validPassword) {
                return resolve(false);
            }

            const token = generateToken({
                id: user.id,
                name: user.name,
                role: user.role
            });

            resolve({
                token,
                user: {
                    id: user.id,
                    name: user.name,
                    role: user.role,
                    email: user.email
                }
            });

        });

    });

};

const getAccountStatus = async (userId) => {
    const [rows] = await db.promise().query("SELECT id, status FROM users WHERE id = ? LIMIT 1", [userId]);
    return rows[0] || null;
};

module.exports = {
    login,
    getAccountStatus
};
