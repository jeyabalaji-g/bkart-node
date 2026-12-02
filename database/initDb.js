// All appointment and billing demo values seeded here are fictional; patient IDs reference existing database rows.
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");

async function initDatabase() {
    console.log("==========================================");
    console.log("Initializing EHR MySQL Database Schema...");
    console.log("==========================================");

    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || "localhost",
        port: process.env.DB_PORT || 3306,
        user: process.env.DB_USER || "root",
        password: process.env.DB_PASSWORD || "",
        database: process.env.DB_NAME || "bkart_ehr",
        multipleStatements: true
    });

    try {
        console.log(`Connected to MySQL database: ${process.env.DB_NAME}`);

        // 1. Run Migration Script
        const migrationPath = path.join(__dirname, "migrations", "001_create_ehr_tables.sql");
        const migrationSql = fs.readFileSync(migrationPath, "utf8");
        await connection.query(migrationSql);
        console.log("✓ Successfully executed 001_create_ehr_tables.sql");

        // 2. Run Seed Script
        const seedPath = path.join(__dirname, "seeds", "001_seed_ehr_data.sql");
        const seedSql = fs.readFileSync(seedPath, "utf8");
        await connection.query(seedSql);
        console.log("✓ Successfully executed 001_seed_ehr_data.sql");

        // 3. Seed fictional sample appointments if the table is empty.
        const [existingAppts] = await connection.query("SELECT COUNT(*) as count FROM appointments");
        if (existingAppts[0].count === 0) {
            console.log("Seeding initial appointments linked to existing patients...");
            const [patientRows] = await connection.query("SELECT id FROM patients LIMIT 6");
            const patientIds = patientRows.map(p => p.id);

            if (patientIds.length > 0) {
                const sampleAppointments = [
                    {
                        number: "APT-1001",
                        patientId: patientIds[0],
                        providerId: 2,
                        providerName: "Dr. Morgan Example",
                        dept: "Cardiology",
                        date: "2026-11-12",
                        startTime: "09:00",
                        endTime: "09:30",
                        type: "Consultation",
                        status: "Confirmed",
                        reason: "Routine cardiac checkup and BP evaluation",
                        notes: "Patient reported occasional dizziness in morning."
                    },
                    {
                        number: "APT-1002",
                        patientId: patientIds[1 % patientIds.length],
                        providerId: 2,
                        providerName: "Dr. Jordan Sample",
                        dept: "Neurology",
                        date: "2026-11-12",
                        startTime: "10:00",
                        endTime: "10:45",
                        type: "Follow-up",
                        status: "Checked In",
                        reason: "Migraine management and prescription review",
                        notes: "Patient responded well to current preventive therapy."
                    },
                    {
                        number: "APT-1003",
                        patientId: patientIds[2 % patientIds.length],
                        providerId: 2,
                        providerName: "Dr. Casey Demo",
                        dept: "Pediatrics",
                        date: "2026-11-12",
                        startTime: "11:00",
                        endTime: "11:30",
                        type: "Routine Checkup",
                        status: "In Progress",
                        reason: "Annual pediatric developmental assessment",
                        notes: "Vitals normal, height and weight at 65th percentile."
                    },
                    {
                        number: "APT-1004",
                        patientId: patientIds[3 % patientIds.length],
                        providerId: 4,
                        providerName: "Dr. Riley Fiction",
                        dept: "Orthopedics",
                        date: "2026-11-12",
                        startTime: "14:00",
                        endTime: "14:30",
                        type: "Consultation",
                        status: "Scheduled",
                        reason: "Right knee arthralgia post-exercise",
                        notes: "X-ray requested prior to visit."
                    },
                    {
                        number: "APT-1005",
                        patientId: patientIds[4 % patientIds.length],
                        providerId: 4,
                        providerName: "Dr. Avery Placeholder",
                        dept: "General Medicine",
                        date: "2026-11-12",
                        startTime: "15:00",
                        endTime: "15:30",
                        type: "Telehealth",
                        status: "Scheduled",
                        reason: "Lab result consultation & lipid profile review",
                        notes: "Fast glucose was slightly elevated (108 mg/dL)."
                    },
                    {
                        number: "APT-1006",
                        patientId: patientIds[5 % patientIds.length],
                        providerId: 2,
                        providerName: "Dr. Morgan Example",
                        dept: "Cardiology",
                        date: "2026-11-13",
                        startTime: "09:30",
                        endTime: "10:15",
                        type: "Follow-up",
                        status: "Scheduled",
                        reason: "Holter monitor readout and ECG review",
                        notes: "Review 48-hr monitor trace."
                    }
                ];

                for (const appt of sampleAppointments) {
                    await connection.query(
                        `INSERT INTO appointments 
                        (appointment_number, patient_id, provider_id, provider_name, department, appointment_date, start_time, end_time, appointment_type, status, reason_for_visit, notes)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [
                            appt.number,
                            appt.patientId,
                            appt.providerId,
                            appt.providerName,
                            appt.dept,
                            appt.date,
                            appt.startTime,
                            appt.endTime,
                            appt.type,
                            appt.status,
                            appt.reason,
                            appt.notes
                        ]
                    );
                }
                console.log(`✓ Seeded ${sampleAppointments.length} initial appointments`);
            }
        }

        // 4. Seed fictional sample invoices and payments if the table is empty.
        const [existingInvoices] = await connection.query("SELECT COUNT(*) as count FROM invoices");
        if (existingInvoices[0].count === 0) {
            console.log("Seeding initial invoices and payments...");
            const [patientRows] = await connection.query("SELECT id FROM patients LIMIT 4");
            const patientIds = patientRows.map(p => p.id);

            if (patientIds.length > 0) {
                // Invoice 1: Paid in full
                const [inv1Res] = await connection.query(
                    `INSERT INTO invoices 
                    (invoice_number, patient_id, invoice_date, due_date, subtotal, tax_amount, total_amount, paid_amount, balance_amount, status, notes)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        "INV-2026-001",
                        patientIds[0],
                        "2026-11-01",
                        "2026-11-15",
                        280.00,
                        0.00,
                        280.00,
                        280.00,
                        0.00,
                        "Paid",
                        "Routine consultation and ECG diagnostic"
                    ]
                );
                const inv1Id = inv1Res.insertId;

                await connection.query(
                    `INSERT INTO invoice_items (invoice_id, service_code, description, quantity, unit_price, tax_rate, line_total)
                    VALUES 
                    (?, '99213', 'Office Visit - Level 3 Established Patient', 1, 150.00, 0.00, 150.00),
                    (?, '93000', 'Electrocardiogram (ECG) with interpretation', 1, 130.00, 0.00, 130.00)`,
                    [inv1Id, inv1Id]
                );

                await connection.query(
                    `INSERT INTO payments (payment_number, invoice_id, patient_id, payment_date, amount, payment_method, transaction_reference, notes)
                    VALUES (?, ?, ?, '2026-11-01', 280.00, 'Credit Card', 'TXN-998214', 'Paid in full at checkout')`,
                    ["PAY-501", inv1Id, patientIds[0]]
                );

                // Invoice 2: Partially Paid
                const [inv2Res] = await connection.query(
                    `INSERT INTO invoices 
                    (invoice_number, patient_id, invoice_date, due_date, subtotal, tax_amount, total_amount, paid_amount, balance_amount, status, notes)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        "INV-2026-002",
                        patientIds[1 % patientIds.length],
                        "2026-11-03",
                        "2026-11-17",
                        350.00,
                        0.00,
                        350.00,
                        200.00,
                        150.00,
                        "Partially Paid",
                        "Neurology consultation and lab panel"
                    ]
                );
                const inv2Id = inv2Res.insertId;

                await connection.query(
                    `INSERT INTO invoice_items (invoice_id, service_code, description, quantity, unit_price, tax_rate, line_total)
                    VALUES 
                    (?, '99214', 'Office Visit - Level 4 Comprehensive', 1, 220.00, 0.00, 220.00),
                    (?, '80053', 'Comprehensive Metabolic Panel (CMP)', 1, 130.00, 0.00, 130.00)`,
                    [inv2Id, inv2Id]
                );

                await connection.query(
                    `INSERT INTO payments (payment_number, invoice_id, patient_id, payment_date, amount, payment_method, transaction_reference, notes)
                    VALUES (?, ?, ?, '2026-11-03', 200.00, 'Card', 'TXN-481920', 'Partial co-pay received')`,
                    ["PAY-502", inv2Id, patientIds[1 % patientIds.length]]
                );

                // Invoice 3: Pending
                const [inv3Res] = await connection.query(
                    `INSERT INTO invoices 
                    (invoice_number, patient_id, invoice_date, due_date, subtotal, tax_amount, total_amount, paid_amount, balance_amount, status, notes)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        "INV-2026-003",
                        patientIds[2 % patientIds.length],
                        "2026-11-05",
                        "2026-11-20",
                        180.00,
                        0.00,
                        180.00,
                        0.00,
                        180.00,
                        "Pending",
                        "Pediatric well-child examination"
                    ]
                );
                const inv3Id = inv3Res.insertId;

                await connection.query(
                    `INSERT INTO invoice_items (invoice_id, service_code, description, quantity, unit_price, tax_rate, line_total)
                    VALUES (?, '99383', 'Initial Comprehensive Preventive Medicine', 1, 180.00, 0.00, 180.00)`,
                    [inv3Id]
                );

                console.log("✓ Seeded sample invoices, line items, and payments successfully");
            }
        }

        console.log("==========================================");
        console.log("EHR Database Initialization Complete!");
        console.log("==========================================");
    } catch (error) {
        console.error("Database initialization failed:", error);
        throw error;
    } finally {
        await connection.end();
    }
}

if (require.main === module) {
    initDatabase().then(() => process.exit(0)).catch(() => process.exit(1));
}

module.exports = initDatabase;
