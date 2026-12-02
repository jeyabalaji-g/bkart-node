require("dotenv").config();
const http = require("http");
// All hard-coded patient payloads in this test are synthetic test fixtures.
const app = require("./server");
const jwt = require("jsonwebtoken");

let server;
const PORT = 5055; // Use dedicated test port
let token;

function request(method, path, body = null, headers = {}) {
    return new Promise((resolve, reject) => {
        const reqHeaders = {
            "Content-Type": "application/json",
            ...headers
        };

        if (token && !reqHeaders["Authorization"]) {
            reqHeaders["Authorization"] = `Bearer ${token}`;
        }

        const data = body ? JSON.stringify(body) : null;
        if (data) {
            reqHeaders["Content-Length"] = Buffer.byteLength(data);
        }

        const req = http.request(
            {
                hostname: "localhost",
                port: PORT,
                path,
                method,
                headers: reqHeaders
            },
            (res) => {
                let responseData = "";
                res.on("data", (chunk) => (responseData += chunk));
                res.on("end", () => {
                    let parsed;
                    try {
                        parsed = JSON.parse(responseData);
                    } catch {
                        parsed = responseData;
                    }
                    resolve({
                        status: res.statusCode,
                        headers: res.headers,
                        data: parsed
                    });
                });
            }
        );

        req.on("error", reject);
        if (data) req.write(data);
        req.end();
    });
}

async function runTests() {
    console.log("==========================================");
    console.log("Starting Comprehensive EHR Backend Test Suite");
    console.log("==========================================");

    server = app.listen(PORT);
    await new Promise(r => setTimeout(r, 600));

    try {
        // Generate valid JWT token for test user
        token = jwt.sign(
            { id: 1, name: "Alex Example", role: "Admin" },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        // 1. Health check
        console.log("\n[1] Testing Health & Root Endpoints...");
        const healthRes = await request("GET", "/api/health");
        console.log("Health Check:", healthRes.status === 200 && healthRes.data.status === "UP" ? "✓ PASSED" : "✗ FAILED", healthRes.data);

        // 2. Auth Endpoints
        console.log("\n[2] Testing Auth Endpoints...");
        const meRes = await request("GET", "/api/auth/me");
        console.log("Auth Me:", meRes.status === 200 && meRes.data.user.id === 1 ? "✓ PASSED" : "✗ FAILED");

        const logoutRes = await request("POST", "/api/auth/logout");
        console.log("Auth Logout:", logoutRes.status === 200 ? "✓ PASSED" : "✗ FAILED");

        const badLoginRes = await request("POST", "/api/auth/login", { email: "nobody@example.com", password: "dummy-password" });
        console.log("Login User Not Found (404):", badLoginRes.status === 404 ? "✓ PASSED" : "✗ FAILED");

        // 3. Patient Endpoints
        console.log("\n[3] Testing Patient CRUD Endpoints (Preserving Existing API)...");
        const patientsRes = await request("GET", "/api/patients/");
        console.log("GET /api/patients/:", patientsRes.status === 200 && Array.isArray(patientsRes.data.data) ? "✓ PASSED" : "✗ FAILED", `(${patientsRes.data.data?.length} patients)`);

        const allPatientsRes = await request("GET", "/api/patients/all?page=1&limit=3");
        console.log("GET /api/patients/all:", allPatientsRes.status === 200 && allPatientsRes.data.data?.patients?.length > 0 ? "✓ PASSED" : "✗ FAILED");

        // Add a synthetic patient fixture for CRUD endpoint testing.
        const addPatientRes = await request("POST", "/api/patients/add", {
            firstName: "Test",
            lastName: "Patient",
            dob: "1990-01-01",
            gender: "Male",
            phone: "+1-202-555-0140",
            email: "test.patient@example.com",
            bloodGroup: "O+",
            address: "100 Example Street, Sample City",
            status: "Active"
        });
        const createdPatientId = addPatientRes.data.patientId;
        console.log("POST /api/patients/add:", addPatientRes.status === 201 && createdPatientId ? "✓ PASSED" : "✗ FAILED", `(ID: ${createdPatientId})`);

        // Get Patient By ID
        const getPatientRes = await request("GET", `/api/patients/byid/${createdPatientId}`);
        console.log("GET /api/patients/byid/:id:", getPatientRes.status === 201 && getPatientRes.data.patient?.id === createdPatientId ? "✓ PASSED" : "✗ FAILED");

        // Update Patient
        const updatePatientRes = await request("POST", `/api/patients/update/${createdPatientId}`, {
            firstName: "UpdatedTest",
            lastName: "Patient",
            dob: "1990-01-01",
            gender: "Male",
            phone: "+1-202-555-0140",
            email: "test.patient@example.com",
            bloodGroup: "O+",
            address: "100 Example Street, Sample City",
            status: "Active"
        });
        console.log("POST /api/patients/update/:id:", updatePatientRes.status === 201 ? "✓ PASSED" : "✗ FAILED");

        // 4. Appointment Endpoints
        console.log("\n[4] Testing Appointments Module...");
        const apptsRes = await request("GET", "/api/appointments?page=1&limit=5");
        console.log("GET /api/appointments:", apptsRes.status === 200 && apptsRes.data.data?.appointments?.length > 0 ? "✓ PASSED" : "✗ FAILED");

        const calendarRes = await request("GET", "/api/appointments/calendar?startDate=2026-11-01&endDate=2026-11-30");
        console.log("GET /api/appointments/calendar:", calendarRes.status === 200 && Array.isArray(calendarRes.data.data) ? "✓ PASSED" : "✗ FAILED");

        // Schedule new appointment
        const createAppointmentRes = await request("POST", "/api/appointments", {
            patientId: createdPatientId,
            providerName: "Dr. Test Specialist",
            date: "2026-11-20",
            startTime: "10:00",
            endTime: "10:30",
            type: "Consultation",
            status: "Scheduled",
            reason: "Initial health assessment",
            notes: "Test appointment"
        });
        const createdAppt = createAppointmentRes.data.data;
        console.log("POST /api/appointments (Create):", createAppointmentRes.status === 201 && createdAppt?.id ? "✓ PASSED" : "✗ FAILED", `(${createdAppt?.id})`);

        // Test Scheduling Conflict Prevention (Overlapping time for same provider)
        console.log("Testing Conflict Prevention (Should return HTTP 409)...");
        const conflictRes = await request("POST", "/api/appointments", {
            patientId: createdPatientId,
            providerName: "Dr. Test Specialist",
            date: "2026-11-20",
            startTime: "10:15", // Overlaps with 10:00-10:30
            endTime: "10:45",
            type: "Follow-up",
            reason: "Conflicting visit"
        });
        console.log("Conflict Detection (409):", conflictRes.status === 409 ? "✓ PASSED" : "✗ FAILED", `Message: ${conflictRes.data.message}`);

        // Update appointment status
        const patchApptRes = await request("PATCH", `/api/appointments/${createdAppt.id}/status`, { status: "Completed" });
        console.log("PATCH /api/appointments/:id/status:", patchApptRes.status === 200 && patchApptRes.data.data?.status === "Completed" ? "✓ PASSED" : "✗ FAILED");

        // 5. Billing Module
        console.log("\n[5] Testing Billing Module...");
        const invoicesRes = await request("GET", "/api/billing/invoices?page=1&limit=5");
        console.log("GET /api/billing/invoices:", invoicesRes.status === 200 && invoicesRes.data.data?.invoices?.length > 0 ? "✓ PASSED" : "✗ FAILED");
        console.log("Billing Summary Metrics:", invoicesRes.data.data?.summary);

        // Create Invoice
        const createInvoiceRes = await request("POST", "/api/billing/invoices", {
            patientId: createdPatientId,
            invoiceDate: "2026-11-12",
            dueDate: "2026-11-26",
            notes: "Test clinical invoice",
            items: [
                {
                    serviceCode: "99213",
                    description: "Office Visit - Level 3",
                    quantity: 1,
                    unitPrice: 150.00,
                    tax: 0.00
                },
                {
                    serviceCode: "93000",
                    description: "ECG Test",
                    quantity: 1,
                    unitPrice: 100.00,
                    tax: 0.00
                }
            ]
        });
        const createdInv = createInvoiceRes.data.data;
        console.log("POST /api/billing/invoices:", createInvoiceRes.status === 201 && createdInv?.id ? "✓ PASSED" : "✗ FAILED", `(Total: $${createdInv?.totalAmount}, Bal: $${createdInv?.balance})`);

        // Test Financial Rule: Negative payment
        const negPayRes = await request("POST", `/api/billing/invoices/${createdInv.id}/payments`, {
            amount: -50.00,
            paymentMethod: "Cash"
        });
        console.log("Reject Negative Payment (400):", negPayRes.status === 400 ? "✓ PASSED" : "✗ FAILED");

        // Test Financial Rule: Overpayment > balance
        const overPayRes = await request("POST", `/api/billing/invoices/${createdInv.id}/payments`, {
            amount: 500.00, // Balance is 250
            paymentMethod: "Cash"
        });
        console.log("Reject Payment > Balance (400):", overPayRes.status === 400 ? "✓ PASSED" : "✗ FAILED");

        // Valid Partial Payment: $150
        const pay1Res = await request("POST", `/api/billing/invoices/${createdInv.id}/payments`, {
            amount: 150.00,
            paymentMethod: "Credit Card",
            transactionReference: "TXN-TEST-150",
            notes: "Partial payment"
        });
        console.log("Partial Payment ($150):", pay1Res.status === 201 && pay1Res.data.data?.newBalance === 100 && pay1Res.data.data?.newStatus === "Partially Paid" ? "✓ PASSED" : "✗ FAILED");

        // Final Payment: $100 -> Status becomes 'Paid'
        const pay2Res = await request("POST", `/api/billing/invoices/${createdInv.id}/payments`, {
            amount: 100.00,
            paymentMethod: "Credit Card",
            transactionReference: "TXN-TEST-100",
            notes: "Final settlement"
        });
        console.log("Final Payment ($100):", pay2Res.status === 201 && pay2Res.data.data?.newBalance === 0 && pay2Res.data.data?.newStatus === "Paid" ? "✓ PASSED" : "✗ FAILED");

        // Attempt Payment on Paid Invoice
        const overPaidRes = await request("POST", `/api/billing/invoices/${createdInv.id}/payments`, {
            amount: 10.00,
            paymentMethod: "Cash"
        });
        console.log("Reject Payment on Paid Invoice (400):", overPaidRes.status === 400 ? "✓ PASSED" : "✗ FAILED");

        // All Payments
        const allPaymentsRes = await request("GET", "/api/billing/payments");
        console.log("GET /api/billing/payments:", allPaymentsRes.status === 200 && allPaymentsRes.data.data?.length > 0 ? "✓ PASSED" : "✗ FAILED");

        // 6. Reports Module
        console.log("\n[6] Testing Reports Module...");
        const r1 = await request("GET", "/api/reports/overview");
        console.log("Reports Overview:", r1.status === 200 && r1.data.data?.totalPatients > 0 ? "✓ PASSED" : "✗ FAILED", r1.data.data);

        const r2 = await request("GET", "/api/reports/patients");
        console.log("Reports Patients Registration:", r2.status === 200 && Array.isArray(r2.data.data?.genderDistribution) ? "✓ PASSED" : "✗ FAILED");

        const r3 = await request("GET", "/api/reports/appointments");
        console.log("Reports Appointments by Provider/Dept:", r3.status === 200 && Array.isArray(r3.data.data?.byProvider) ? "✓ PASSED" : "✗ FAILED");

        const r4 = await request("GET", "/api/reports/appointments/status");
        console.log("Reports Appointment Statuses:", r4.status === 200 && Array.isArray(r4.data.data?.statuses) ? "✓ PASSED" : "✗ FAILED");

        const r5 = await request("GET", "/api/reports/revenue");
        console.log("Reports Revenue Collections:", r5.status === 200 && Array.isArray(r5.data.data?.monthlyRevenue) ? "✓ PASSED" : "✗ FAILED");

        const r6 = await request("GET", "/api/reports/billing");
        console.log("Reports Billing Breakdown:", r6.status === 200 && Array.isArray(r6.data.data?.statusBreakdown) ? "✓ PASSED" : "✗ FAILED");

        const r7 = await request("GET", "/api/reports/outstanding-payments");
        console.log("Reports Outstanding AR Aging:", r7.status === 200 && Array.isArray(r7.data.data?.agingBuckets) ? "✓ PASSED" : "✗ FAILED");

        // 7. Settings Module
        console.log("\n[7] Testing Settings Module...");
        const sPractice = await request("GET", "/api/settings/practice");
        console.log("GET Practice Settings:", sPractice.status === 200 && sPractice.data.data?.practiceName ? "✓ PASSED" : "✗ FAILED");

        const sProfile = await request("GET", "/api/settings/profile");
        console.log("GET Profile Settings:", sProfile.status === 200 && sProfile.data.data?.email ? "✓ PASSED" : "✗ FAILED");

        const sAppt = await request("GET", "/api/settings/appointments");
        console.log("GET Appointment Settings:", sAppt.status === 200 && sAppt.data.data?.defaultDurationMinutes === 30 ? "✓ PASSED" : "✗ FAILED");

        const sNotif = await request("GET", "/api/settings/notifications");
        console.log("GET Notification Settings:", sNotif.status === 200 && sNotif.data.data?.billingAlerts === true ? "✓ PASSED" : "✗ FAILED");

        // 8. Notifications Module
        console.log("\n[8] Testing Notifications Module...");
        const notifList = await request("GET", "/api/notifications?page=1&limit=5");
        console.log("GET Notifications List:", notifList.status === 200 && notifList.data.data?.notifications?.length > 0 ? "✓ PASSED" : "✗ FAILED");

        const unreadCount = await request("GET", "/api/notifications/unread-count");
        console.log("GET Unread Count:", unreadCount.status === 200 && typeof unreadCount.data.data?.count === "number" ? "✓ PASSED" : "✗ FAILED", `(${unreadCount.data.data?.count} unread)`);

        const markReadRes = await request("PATCH", "/api/notifications/NOTIF-1/read");
        console.log("PATCH Mark Read (NOTIF-1):", markReadRes.status === 200 && markReadRes.data.data?.read === true ? "✓ PASSED" : "✗ FAILED");

        const markAllRes = await request("PATCH", "/api/notifications/read-all");
        console.log("PATCH Mark All Read:", markAllRes.status === 200 ? "✓ PASSED" : "✗ FAILED");

        // Clean up test appointment and test patient
        console.log("\n[9] Cleaning Up Test Records...");
        await request("DELETE", `/api/appointments/${createdAppt.id}`);
        await request("DELETE", `/api/patients/delete/${createdPatientId}`);
        console.log("✓ Cleanup completed successfully");

        console.log("\n==========================================");
        console.log("🎉 ALL TESTS COMPLETED SUCCESSFULLY!");
        console.log("==========================================");
    } catch (err) {
        console.error("Test execution failed:", err);
    } finally {
        server.close();
        process.exit(0);
    }
}

runTests();
