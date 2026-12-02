const db = require("../config/db");

const getSummary = async ({ range = "today", provider = "" } = {}) => {
    const pool = db.promise();
    const rangeDays = { today: 1, "7days": 7, "30days": 30 }[range] || 1;
    const providerName = provider.trim();
    const providerFilter = [providerName, providerName];
    const queries = [
        pool.query(`SELECT
            SUM(CASE WHEN a.appointment_date = CURDATE() THEN 1 ELSE 0 END) AS today_count,
            SUM(CASE WHEN a.appointment_date = DATE_SUB(CURDATE(), INTERVAL 1 DAY) THEN 1 ELSE 0 END) AS previous_count,
            SUM(CASE WHEN a.appointment_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ? DAY) THEN 1 ELSE 0 END) AS range_count,
            SUM(CASE WHEN a.appointment_date = CURDATE() AND a.status = 'No Show' THEN 1 ELSE 0 END) AS no_show_count,
            SUM(CASE WHEN a.appointment_date = CURDATE() AND a.status NOT IN ('Cancelled', 'No Show') THEN 1 ELSE 0 END) AS eligible_count,
            SUM(CASE WHEN a.appointment_date = DATE_SUB(CURDATE(), INTERVAL 1 DAY) AND a.status = 'No Show' THEN 1 ELSE 0 END) AS previous_no_show,
            SUM(CASE WHEN a.appointment_date = DATE_SUB(CURDATE(), INTERVAL 1 DAY) AND a.status NOT IN ('Cancelled', 'No Show') THEN 1 ELSE 0 END) AS previous_eligible
            FROM appointments a WHERE (? = '' OR a.provider_name = ?)`, [rangeDays - 1, ...providerFilter]),
        pool.query(`SELECT
            SUM(CASE WHEN p.created_at >= DATE_FORMAT(CURDATE(), '%Y-%m-01') THEN 1 ELSE 0 END) AS current_count,
            SUM(CASE WHEN p.created_at >= DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01') AND p.created_at < DATE_FORMAT(CURDATE(), '%Y-%m-01') THEN 1 ELSE 0 END) AS previous_count
            FROM patients p WHERE (? = 1)`, [1]),
        pool.query(`SELECT
            SUM(CASE WHEN i.invoice_date >= DATE_FORMAT(CURDATE(), '%Y-%m-01') THEN i.paid_amount ELSE 0 END) AS current_revenue,
            SUM(CASE WHEN i.invoice_date >= DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01') AND i.invoice_date < DATE_FORMAT(CURDATE(), '%Y-%m-01') THEN i.paid_amount ELSE 0 END) AS previous_revenue,
            SUM(CASE WHEN i.status != 'Cancelled' THEN i.balance_amount ELSE 0 END) AS outstanding,
            SUM(CASE WHEN i.status != 'Cancelled' AND i.invoice_date >= DATE_FORMAT(CURDATE(), '%Y-%m-01') THEN i.balance_amount ELSE 0 END) AS current_outstanding,
            SUM(CASE WHEN i.status != 'Cancelled' AND i.invoice_date >= DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 1 MONTH), '%Y-%m-01') AND i.invoice_date < DATE_FORMAT(CURDATE(), '%Y-%m-01') THEN i.balance_amount ELSE 0 END) AS previous_outstanding
            FROM invoices i WHERE (? = 1)`, [1]),
        pool.query(`SELECT a.appointment_date, a.start_time, a.end_time, a.appointment_type, a.status,
            a.appointment_number, a.provider_name, a.department, p.id AS patient_id,
            CONCAT(p.first_name, ' ', p.last_name) AS patient_name
            FROM appointments a JOIN patients p ON p.id = a.patient_id
            WHERE a.appointment_date = CURDATE() AND (? = '' OR a.provider_name = ?)
            ORDER BY a.start_time LIMIT 100`, providerFilter),
        pool.query(`SELECT monthly.month_start, SUM(monthly.paid_amount) AS revenue FROM (
            SELECT DATE_FORMAT(i.invoice_date, '%Y-%m-01') AS month_start, i.paid_amount
            FROM invoices i WHERE i.invoice_date >= DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 5 MONTH)
              AND i.status != 'Cancelled' AND (? = 1)
        ) monthly GROUP BY monthly.month_start ORDER BY monthly.month_start`, [1]),
        pool.query(`SELECT i.status, COUNT(*) AS count FROM invoices i
            WHERE i.status != 'Cancelled' AND (? = 1) GROUP BY i.status`, [1]),
        pool.query(`SELECT a.status, COUNT(*) AS count FROM appointments a
            WHERE a.appointment_date BETWEEN DATE_SUB(CURDATE(), INTERVAL ? DAY) AND CURDATE()
              AND (? = '' OR a.provider_name = ?) GROUP BY a.status`, [rangeDays - 1, ...providerFilter]),
        pool.query(`SELECT p.id, p.first_name, p.last_name, p.created_at FROM patients p
            WHERE (? = 1) ORDER BY p.created_at DESC LIMIT 5`, [1]),
        pool.query(`SELECT a.appointment_number, a.appointment_date, a.start_time, a.status,
            a.appointment_type, a.provider_name, p.id AS patient_id,
            CONCAT(p.first_name, ' ', p.last_name) AS patient_name
            FROM appointments a JOIN patients p ON p.id = a.patient_id
            WHERE a.appointment_date > CURDATE() AND a.appointment_date <= DATE_ADD(CURDATE(), INTERVAL 7 DAY)
              AND a.status IN ('Scheduled', 'Confirmed') AND (? = '' OR a.provider_name = ?)
            ORDER BY a.appointment_date, a.start_time LIMIT 8`, providerFilter),
        pool.query(`SELECT id, action, entity_type, entity_id, details, created_at FROM audit_logs
            WHERE (? = 1) ORDER BY created_at DESC LIMIT 6`, [1]),
        pool.query(`SELECT
            SUM(CASE WHEN a.status IN ('Scheduled', 'Confirmed') AND a.appointment_date = CURDATE() THEN 1 ELSE 0 END) AS unconfirmed,
            (SELECT COUNT(*) FROM invoices i WHERE i.status != 'Cancelled' AND i.balance_amount > 0 AND i.due_date < CURDATE()) AS overdue,
            (SELECT COUNT(*) FROM patients p WHERE p.phone IS NULL OR p.phone = '' OR p.email IS NULL OR p.email = '') AS incomplete
            FROM appointments a WHERE (? = '' OR a.provider_name = ?)`, providerFilter)
    ];
    const results = await Promise.all(queries);
    const rows = results.map(([data]) => Array.isArray(data) ? data : []);
    const [appointmentMetrics = {}] = rows[0];
    const [patientMetrics = {}] = rows[1];
    const [billingMetrics = {}] = rows[2];
    const pct = (current, previous) => Number(previous) ? Number((((Number(current) - Number(previous)) / Number(previous)) * 100).toFixed(1)) : (Number(current) ? 100 : 0);
    const trend = (current, previous) => ({ changePct: pct(current || 0, previous || 0), direction: Number(current || 0) >= Number(previous || 0) ? "up" : "down" });
    const amount = (value) => Number(Number(value || 0).toFixed(2));
    const revenue = rows[4].map((item) => ({ month: item.month_start, value: amount(item.revenue) }));
    const statuses = ["Scheduled", "Confirmed", "Checked In", "In Progress", "Completed", "Cancelled", "No Show"];
    const appointmentStatus = statuses.map((status) => ({ label: status, value: Number(rows[6].find((item) => item.status === status)?.count || 0) }));
    const billingStatus = ["Paid", "Pending", "Overdue"].map((status) => ({ label: status, value: Number(rows[5].find((item) => item.status === status)?.count || 0) }));
    const currentMonthRevenue = amount(billingMetrics.current_revenue);
    const previousMonthRevenue = amount(billingMetrics.previous_revenue);
    const outstanding = amount(billingMetrics.outstanding);
    return {
        filters: { range, provider: providerName },
        kpis: {
            appointmentsToday: { value: Number(appointmentMetrics.today_count || 0), ...trend(appointmentMetrics.today_count, appointmentMetrics.previous_count) },
            newPatientsMonth: { value: Number(patientMetrics.current_count || 0), ...trend(patientMetrics.current_count, patientMetrics.previous_count) },
            revenueMonth: { value: currentMonthRevenue, ...trend(currentMonthRevenue, previousMonthRevenue) },
            outstandingBalance: { value: outstanding, ...trend(billingMetrics.current_outstanding, billingMetrics.previous_outstanding) },
            noShowRate: {
                value: Number(appointmentMetrics.eligible_count) ? Number(((appointmentMetrics.no_show_count / appointmentMetrics.eligible_count) * 100).toFixed(1)) : 0,
                ...trend(
                    Number(appointmentMetrics.eligible_count) ? appointmentMetrics.no_show_count / appointmentMetrics.eligible_count : 0,
                    Number(appointmentMetrics.previous_eligible) ? appointmentMetrics.previous_no_show / appointmentMetrics.previous_eligible : 0
                )
            }
        },
        todaySchedule: rows[3].map((item) => ({ id: item.appointment_number, time: item.start_time, endTime: item.end_time, patientId: item.patient_id, patientName: item.patient_name, type: item.appointment_type, provider: item.provider_name || "Unassigned", department: item.department, status: item.status })),
        revenueTrend: revenue,
        billingSummary: billingStatus,
        appointmentStatus,
        recentPatients: rows[7].map((item) => ({ id: item.id, name: `${item.first_name} ${item.last_name}`, createdAt: item.created_at })),
        upcomingAppointments: rows[8].map((item) => ({ id: item.appointment_number, date: item.appointment_date, time: item.start_time, patientId: item.patient_id, patientName: item.patient_name, type: item.appointment_type, provider: item.provider_name, status: item.status })),
        alerts: [
            { id: "overdue", label: "Overdue invoices", count: Number(rows[10][0]?.overdue || 0), severity: "high" },
            { id: "unconfirmed", label: "Appointments to confirm", count: Number(rows[10][0]?.unconfirmed || 0), severity: "medium" },
            { id: "incomplete", label: "Incomplete patient records", count: Number(rows[10][0]?.incomplete || 0), severity: "low" }
        ],
        recentActivity: rows[9].map((item) => ({ id: item.id, action: item.action, entityType: item.entity_type, entityId: item.entity_id, details: item.details, createdAt: item.created_at }))
    };
};

module.exports = { getSummary };
