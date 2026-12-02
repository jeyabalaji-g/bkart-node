const db = require("../config/db");

const getPatients = () => {
    return new Promise((resolve, reject) => {

        const sql = "SELECT * FROM patients";

        db.query(sql, (err, result) => {

            if (err) {
                reject(err);
            } else {
                resolve(result);
            }

        });

    });
};
const getAllPatients = (
    page = 1,
    limit = 5,
    search = "",
    gender = "All",
    status = "All",
    sortby = "Newest"
) => {

    return new Promise((resolve, reject) => {

        const offset = (page - 1) * limit;

        const conditions = [];
        const params = [];

        // Search
        if (search) {
            conditions.push("CONCAT(first_name,' ',last_name) LIKE ?");
            params.push(`%${search}%`);
        }

        // Gender
        if (gender !== "All") {
            conditions.push("gender = ?");
            params.push(gender);
        }

        // Status
        if (status !== "All") {
            conditions.push("status = ?");
            params.push(status);
        }

        // WHERE clause
        const where =
            conditions.length > 0
                ? "WHERE " + conditions.join(" AND ")
                : "";

        // Sort
        let orderBy = "ORDER BY id DESC";

        switch (sortby) {

            case "Oldest":
                orderBy = "ORDER BY id ASC";
                break;

            case "A-Z":
                orderBy = "ORDER BY first_name ASC";
                break;

            case "Z-A":
                orderBy = "ORDER BY first_name DESC";
                break;

            default:
                orderBy = "ORDER BY id DESC";
        }

        // Count Query
        const countSql = `
            SELECT COUNT(*) AS total
            FROM patients
            ${where}
        `;

        db.query(countSql, params, (err, countResult) => {

            if (err) return reject(err);

            const totalRecords = countResult[0].total;
            const totalPages = Math.ceil(totalRecords / limit);

            // Patient Query
            const sql = `
                SELECT
                    id,
                    CONCAT(first_name,' ',last_name) AS name,
                    dob,
                    gender,
                    phone,
                    status
                FROM patients
                ${where}
                ${orderBy}
                LIMIT ? OFFSET ?
            `;

            const sqlParams = [
                ...params,
                Number(limit),
                Number(offset)
            ];

            db.query(sql, sqlParams, (err, result) => {

                if (err) return reject(err);

                const patients = result.map(patient => {

                    let age = null;

                    if (patient.dob) {

                        const dob = new Date(patient.dob);
                        const today = new Date();

                        age = today.getFullYear() - dob.getFullYear();

                        const monthDiff =
                            today.getMonth() - dob.getMonth();

                        if (
                            monthDiff < 0 ||
                            (monthDiff === 0 &&
                                today.getDate() < dob.getDate())
                        ) {
                            age--;
                        }
                    }

                    return {
                        ...patient,
                        age,
                        image: `https://i.pravatar.cc/150?img=${(patient.id % 70) + 1}`
                    };
                });

                resolve({
                    patients,
                    totalRecords,
                    currentPage: Number(page),
                    totalPages
                });

            });

        });

    });

};


const getPatientById = (id) => {
    return new Promise((resolve, reject) => {

        const sql = "SELECT * FROM patients WHERE id = ?";

        db.query(sql, [id], (err, result) => {

            if (err) {
                return reject(err);
            }

            const patient = result[0];

            // Calculate Age
            let age = null;

            if (patient.dob) {

                const dob = new Date(patient.dob);
                const today = new Date();

                age = today.getFullYear() - dob.getFullYear();

                const monthDiff = today.getMonth() - dob.getMonth();

                if (
                    monthDiff < 0 ||
                    (monthDiff === 0 && today.getDate() < dob.getDate())
                ) {
                    age--;
                }
            }

            // Format DOB (18 May 1998)
            const formattedDob = patient.dob
                ? new Date(patient.dob).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "long",
                      year: "numeric"
                  })
                : "";

            resolve({
                ...patient,
                age,
                formattedDob,
                image: `https://i.pravatar.cc/150?img=${(patient.id % 70) + 1}`
            });

        });

    });
};
const updatePatient = (patient, id) => {

    return new Promise((resolve, reject) => {

        const sql = `
            UPDATE patients
            SET
                first_name = ?,
                last_name = ?,
                dob = ?,
                gender = ?,
                phone = ?,
                email = ?,
                blood_group = ?,
                address = ?,
                status = ?
            WHERE id = ?
        `;

        db.query(
            sql,
            [
                patient.firstName,
                patient.lastName,
                patient.dob,
                patient.gender,
                patient.phone,
                patient.email,
                patient.bloodGroup,
                patient.address,
                patient.status,
                id
            ],
            (err, result) => {

                if (err) {
                    reject(err);
                } else {
                    resolve(result);
                }

            }
        );

    });

};


const addPatient = (patient) => {

    return new Promise((resolve, reject) => {

        const sql = `
            INSERT INTO patients
            (
                first_name,
                last_name,
                dob,
                gender,
                phone,
                email,
                blood_group,
                address,
                status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        db.query(
            sql,
            [
                patient.firstName,
                patient.lastName,
                patient.dob,
                patient.gender,
                patient.phone,
                patient.email,
                patient.bloodGroup,
                patient.address,
                patient.status
            ],
            (err, result) => {

                if (err) {
                    reject(err);
                } else {
                    resolve(result);
                }

            }
        );

    });

};


const deletePatient = (id) => {

    return new Promise((resolve, reject) => {

        const sql = "DELETE FROM patients WHERE id = ?";

        db.query(sql, [id], (err, result) => {

            if (err) {
                reject(err);
            } else {
                resolve(result);
            }

        });

    });

};


module.exports = {
    getPatients,
    getAllPatients,
    addPatient,
    getPatientById,
    updatePatient,
    deletePatient
}; 