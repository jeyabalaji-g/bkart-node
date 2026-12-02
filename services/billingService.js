const db = require("../config/db");
const { formatDate } = require("../utils/dateUtils");

const billingService = {
    /**
     * Map database row to standard EHR invoice object
     */
    mapRowToInvoice(row, items = [], payments = []) {
        if (!row) return null;
        const patientName = row.patient_name || `${row.first_name || ''} ${row.last_name || ''}`.trim();
        const subtotal = Number(row.subtotal) || 0;
        const taxTotal = Number(row.tax_amount) || 0;
        const totalAmount = Number(row.total_amount) || 0;
        const paidAmount = Number(row.paid_amount) || 0;
        const balance = Number(row.balance_amount) || 0;

        return {
            id: row.invoice_number || String(row.id),
            dbId: row.id,
            invoiceNumber: row.invoice_number,
            invoice_number: row.invoice_number,
            patientId: row.patient_id,
            patient_id: row.patient_id,
            patientName: patientName || `Patient #${row.patient_id}`,
            patient_name: patientName,
            patientPhone: row.patient_phone || row.phone || "",
            patientEmail: row.patient_email || row.email || "",
            invoiceDate: formatDate(row.invoice_date),
            invoice_date: formatDate(row.invoice_date),
            dueDate: formatDate(row.due_date),
            due_date: formatDate(row.due_date),
            subtotal: Number(subtotal.toFixed(2)),
            taxTotal: Number(taxTotal.toFixed(2)),
            taxAmount: Number(taxTotal.toFixed(2)),
            tax_amount: Number(taxTotal.toFixed(2)),
            totalAmount: Number(totalAmount.toFixed(2)),
            total_amount: Number(totalAmount.toFixed(2)),
            paidAmount: Number(paidAmount.toFixed(2)),
            paid_amount: Number(paidAmount.toFixed(2)),
            balance: Number(balance.toFixed(2)),
            balanceAmount: Number(balance.toFixed(2)),
            balance_amount: Number(balance.toFixed(2)),
            status: row.status,
            notes: row.notes,
            items: items.map(item => ({
                id: item.id,
                code: item.service_code || "",
                serviceCode: item.service_code || "",
                service_code: item.service_code || "",
                description: item.description,
                quantity: Number(item.quantity) || 1,
                unitPrice: Number(Number(item.unit_price).toFixed(2)),
                unit_price: Number(Number(item.unit_price).toFixed(2)),
                tax: Number(Number(item.tax_rate).toFixed(2)),
                taxRate: Number(Number(item.tax_rate).toFixed(2)),
                tax_rate: Number(Number(item.tax_rate).toFixed(2)),
                total: Number(Number(item.line_total).toFixed(2)),
                lineTotal: Number(Number(item.line_total).toFixed(2)),
                line_total: Number(Number(item.line_total).toFixed(2))
            })),
            payments: payments.map(p => ({
                id: p.payment_number || String(p.id),
                dbId: p.id,
                paymentNumber: p.payment_number,
                payment_number: p.payment_number,
                invoiceId: row.invoice_number || String(row.id),
                invoice_id: row.id,
                date: formatDate(p.payment_date),
                paymentDate: formatDate(p.payment_date),
                payment_date: formatDate(p.payment_date),
                amount: Number(Number(p.amount).toFixed(2)),
                method: p.payment_method,
                paymentMethod: p.payment_method,
                payment_method: p.payment_method,
                reference: p.transaction_reference || "",
                transactionReference: p.transaction_reference || "",
                transaction_reference: p.transaction_reference || "",
                notes: p.notes || ""
            })),
            createdAt: row.created_at,
            created_at: row.created_at,
            updatedAt: row.updated_at,
            updated_at: row.updated_at
        };
    },

    /**
     * Get invoices with filters, pagination and summary calculation
     */
    async getInvoices({
        page = 1,
        limit = 10,
        search = "",
        status = "",
        patientId = "",
        startDate = "",
        endDate = ""
    } = {}) {
        const pool = db.promise();

        // 1. Calculate Summary Metrics across ALL eligible invoices
        const todayStr = new Date().toISOString().split("T")[0];
        const [allInvoices] = await pool.query(
            "SELECT total_amount, paid_amount, balance_amount, status, due_date FROM invoices WHERE status != 'Cancelled'"
        );

        let totalBilled = 0;
        let totalCollected = 0;
        let outstandingBalance = 0;
        let overdueAmount = 0;

        allInvoices.forEach(inv => {
            const total = Number(inv.total_amount) || 0;
            const paid = Number(inv.paid_amount) || 0;
            const bal = Number(inv.balance_amount) || 0;
            const dueDate = formatDate(inv.due_date);

            totalBilled += total;
            totalCollected += paid;
            outstandingBalance += bal;

            if (inv.status === "Overdue" || (bal > 0 && dueDate < todayStr)) {
                overdueAmount += bal;
            }
        });

        // 2. Build Query with Filters
        const conditions = [];
        const params = [];

        if (search) {
            conditions.push("(i.invoice_number LIKE ? OR CONCAT(p.first_name, ' ', p.last_name) LIKE ? OR CAST(i.patient_id AS CHAR) LIKE ?)");
            const q = `%${search.trim()}%`;
            params.push(q, q, q);
        }

        if (status && status !== "All") {
            conditions.push("i.status = ?");
            params.push(status);
        }

        if (patientId && patientId !== "All") {
            let pid = patientId;
            if (typeof pid === "string" && pid.startsWith("PAT-")) {
                pid = parseInt(pid.replace("PAT-", ""), 10);
            }
            conditions.push("i.patient_id = ?");
            params.push(pid);
        }

        if (startDate) {
            conditions.push("i.invoice_date >= ?");
            params.push(startDate);
        }

        if (endDate) {
            conditions.push("i.invoice_date <= ?");
            params.push(endDate);
        }

        const whereSql = conditions.length > 0 ? "WHERE " + conditions.join(" AND ") : "";

        // Total count
        const countSql = `
            SELECT COUNT(*) AS total
            FROM invoices i
            LEFT JOIN patients p ON i.patient_id = p.id
            ${whereSql}
        `;
        const [countRes] = await pool.query(countSql, params);
        const totalRecords = countRes[0].total;
        const totalPages = Math.ceil(totalRecords / limit) || 1;
        const offset = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);

        // Fetch invoice rows
        const fetchSql = `
            SELECT 
                i.*,
                CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
                p.phone AS patient_phone,
                p.email AS patient_email
            FROM invoices i
            LEFT JOIN patients p ON i.patient_id = p.id
            ${whereSql}
            ORDER BY i.invoice_date DESC, i.id DESC
            LIMIT ? OFFSET ?
        `;

        const [rows] = await pool.query(fetchSql, [...params, parseInt(limit, 10), parseInt(offset, 10)]);

        // For each invoice in current page, load items and payments
        const invoices = await Promise.all(
            rows.map(async (row) => {
                const [items] = await pool.query("SELECT * FROM invoice_items WHERE invoice_id = ?", [row.id]);
                const [payments] = await pool.query("SELECT * FROM payments WHERE invoice_id = ?", [row.id]);
                return this.mapRowToInvoice(row, items, payments);
            })
        );

        return {
            invoices,
            summary: {
                totalBilled: Number(totalBilled.toFixed(2)),
                totalCollected: Number(totalCollected.toFixed(2)),
                outstandingBalance: Number(outstandingBalance.toFixed(2)),
                overdueAmount: Number(overdueAmount.toFixed(2))
            },
            totalRecords,
            totalPages,
            currentPage: Number(page)
        };
    },

    /**
     * Get single invoice by ID (integer primary key or invoice_number like INV-2026-001)
     */
    async getInvoiceById(id) {
        const pool = db.promise();
        const sql = `
            SELECT 
                i.*,
                CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
                p.phone AS patient_phone,
                p.email AS patient_email
            FROM invoices i
            LEFT JOIN patients p ON i.patient_id = p.id
            WHERE i.id = ? OR i.invoice_number = ?
            LIMIT 1
        `;

        const [rows] = await pool.query(sql, [id, id]);
        if (rows.length === 0) {
            const err = new Error("Invoice not found");
            err.status = 404;
            throw err;
        }

        const invoiceRow = rows[0];
        const [items] = await pool.query("SELECT * FROM invoice_items WHERE invoice_id = ?", [invoiceRow.id]);
        const [payments] = await pool.query("SELECT * FROM payments WHERE invoice_id = ?", [invoiceRow.id]);

        return this.mapRowToInvoice(invoiceRow, items, payments);
    },

    /**
     * Create Invoice with line items in a transaction
     */
    async createInvoice(data, creatorId = null) {
        const pool = db.promise();
        const connection = await pool.getConnection();

        try {
            await connection.beginTransaction();

            // 1. Resolve Patient
            let patientId = data.patientId || data.patient_id;
            if (typeof patientId === "string" && patientId.startsWith("PAT-")) {
                patientId = parseInt(patientId.replace("PAT-", ""), 10);
            }
            patientId = parseInt(patientId, 10);

            const [patients] = await connection.query("SELECT id FROM patients WHERE id = ?", [patientId]);
            if (patients.length === 0) {
                const err = new Error(`Patient with ID ${patientId} not found`);
                err.status = 404;
                throw err;
            }

            // 2. Generate unique invoice number
            let invoiceNumber = data.invoiceNumber || data.invoice_number;
            if (!invoiceNumber) {
                const [maxRows] = await connection.query("SELECT MAX(id) as maxId FROM invoices");
                const nextNum = (maxRows[0].maxId || 0) + 1;
                const year = new Date().getFullYear();
                invoiceNumber = `INV-${year}-${String(nextNum).padStart(3, "0")}`;
            }

            const invoiceDate = formatDate(data.invoiceDate || data.invoice_date || new Date());
            const dueDate = formatDate(data.dueDate || data.due_date || new Date(Date.now() + 14 * 86400000));
            const notes = data.notes || "";

            // 3. Calculate Line Items
            const rawItems = data.items || [];
            let subtotal = 0;
            let taxAmount = 0;

            const processedItems = rawItems.map(item => {
                const quantity = Math.max(1, parseInt(item.quantity, 10) || 1);
                const unitPrice = Math.max(0, parseFloat(item.unitPrice !== undefined ? item.unitPrice : item.unit_price) || 0);
                const tax = Math.max(0, parseFloat(item.tax !== undefined ? item.tax : (item.tax_rate || 0)) || 0);
                const lineTotal = Number(((quantity * unitPrice) + tax).toFixed(2));

                subtotal += (quantity * unitPrice);
                taxAmount += tax;

                return {
                    serviceCode: item.serviceCode || item.service_code || item.code || null,
                    description: (item.description || "Medical Service").trim(),
                    quantity,
                    unitPrice: Number(unitPrice.toFixed(2)),
                    taxRate: Number(tax.toFixed(2)),
                    lineTotal
                };
            });

            subtotal = Number(subtotal.toFixed(2));
            taxAmount = Number(taxAmount.toFixed(2));
            const totalAmount = Number((subtotal + taxAmount).toFixed(2));
            const paidAmount = Number(parseFloat(data.paidAmount || data.paid_amount || 0).toFixed(2));
            const balanceAmount = Number(Math.max(0, totalAmount - paidAmount).toFixed(2));

            let status = data.status || "Pending";
            if (balanceAmount === 0 && totalAmount > 0) {
                status = "Paid";
            } else if (paidAmount > 0 && balanceAmount > 0) {
                status = "Partially Paid";
            }

            // 4. Insert Invoice Header
            const insertInvoiceSql = `
                INSERT INTO invoices
                (invoice_number, patient_id, invoice_date, due_date, subtotal, tax_amount, total_amount, paid_amount, balance_amount, status, notes, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `;

            const [invResult] = await connection.query(insertInvoiceSql, [
                invoiceNumber,
                patientId,
                invoiceDate,
                dueDate,
                subtotal,
                taxAmount,
                totalAmount,
                paidAmount,
                balanceAmount,
                status,
                notes,
                creatorId
            ]);

            const invoiceDbId = invResult.insertId;

            // 5. Insert Line Items
            for (const item of processedItems) {
                await connection.query(
                    `INSERT INTO invoice_items (invoice_id, service_code, description, quantity, unit_price, tax_rate, line_total)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [invoiceDbId, item.serviceCode, item.description, item.quantity, item.unitPrice, item.taxRate, item.lineTotal]
                );
            }

            await connection.commit();
            return await this.getInvoiceById(invoiceDbId);
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },

    /**
     * Update an eligible invoice
     */
    async updateInvoice(id, data) {
        const pool = db.promise();
        const current = await this.getInvoiceById(id);

        if (current.status === "Paid" && data.items) {
            const err = new Error("Paid invoices cannot have their line items altered.");
            err.status = 400;
            throw err;
        }

        if (current.status === "Cancelled") {
            const err = new Error("Cancelled invoices cannot be edited.");
            err.status = 400;
            throw err;
        }

        const connection = await pool.getConnection();

        try {
            await connection.beginTransaction();

            const invoiceDate = formatDate(data.invoiceDate || data.invoice_date || current.invoiceDate);
            const dueDate = formatDate(data.dueDate || data.due_date || current.dueDate);
            const notes = data.notes !== undefined ? data.notes : current.notes;

            let subtotal = current.subtotal;
            let taxAmount = current.taxAmount;
            let totalAmount = current.totalAmount;
            let paidAmount = current.paidAmount;
            let balanceAmount = current.balance;
            let status = data.status || current.status;

            if (data.items && Array.isArray(data.items)) {
                // Delete existing items
                await connection.query("DELETE FROM invoice_items WHERE invoice_id = ?", [current.dbId]);

                subtotal = 0;
                taxAmount = 0;

                for (const item of data.items) {
                    const quantity = Math.max(1, parseInt(item.quantity, 10) || 1);
                    const unitPrice = Math.max(0, parseFloat(item.unitPrice !== undefined ? item.unitPrice : item.unit_price) || 0);
                    const tax = Math.max(0, parseFloat(item.tax !== undefined ? item.tax : (item.tax_rate || 0)) || 0);
                    const lineTotal = Number(((quantity * unitPrice) + tax).toFixed(2));

                    subtotal += (quantity * unitPrice);
                    taxAmount += tax;

                    await connection.query(
                        `INSERT INTO invoice_items (invoice_id, service_code, description, quantity, unit_price, tax_rate, line_total)
                         VALUES (?, ?, ?, ?, ?, ?, ?)`,
                        [
                            current.dbId,
                            item.serviceCode || item.service_code || item.code || null,
                            item.description || "Medical Service",
                            quantity,
                            Number(unitPrice.toFixed(2)),
                            Number(tax.toFixed(2)),
                            lineTotal
                        ]
                    );
                }

                subtotal = Number(subtotal.toFixed(2));
                taxAmount = Number(taxAmount.toFixed(2));
                totalAmount = Number((subtotal + taxAmount).toFixed(2));
                balanceAmount = Number(Math.max(0, totalAmount - paidAmount).toFixed(2));

                if (status !== "Cancelled") {
                    if (balanceAmount === 0 && totalAmount > 0) status = "Paid";
                    else if (paidAmount > 0 && balanceAmount > 0) status = "Partially Paid";
                    else if (status !== "Draft" && status !== "Overdue") status = "Pending";
                }
            }

            const updateSql = `
                UPDATE invoices
                SET 
                    invoice_date = ?,
                    due_date = ?,
                    subtotal = ?,
                    tax_amount = ?,
                    total_amount = ?,
                    balance_amount = ?,
                    status = ?,
                    notes = ?
                WHERE id = ?
            `;

            await connection.query(updateSql, [
                invoiceDate,
                dueDate,
                subtotal,
                taxAmount,
                totalAmount,
                balanceAmount,
                status,
                notes,
                current.dbId
            ]);

            await connection.commit();
            return await this.getInvoiceById(current.dbId);
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },

    /**
     * Patch invoice status
     */
    async patchStatus(id, status) {
        const pool = db.promise();
        const current = await this.getInvoiceById(id);

        const validStatuses = ["Draft", "Pending", "Partially Paid", "Paid", "Overdue", "Cancelled"];
        if (!validStatuses.includes(status)) {
            const err = new Error(`Invalid status. Must be one of: ${validStatuses.join(", ")}`);
            err.status = 400;
            throw err;
        }

        await pool.query("UPDATE invoices SET status = ? WHERE id = ?", [status, current.dbId]);
        return await this.getInvoiceById(current.dbId);
    },

    /**
     * Delete draft/unpaid invoice
     */
    async deleteInvoice(id) {
        const pool = db.promise();
        const current = await this.getInvoiceById(id);

        if (current.payments && current.payments.length > 0) {
            const err = new Error("Cannot delete invoice that has recorded payments. Void or cancel it instead.");
            err.status = 400;
            throw err;
        }

        await pool.query("DELETE FROM invoices WHERE id = ?", [current.dbId]);
        return true;
    },

    /**
     * Record payment with atomic transaction & financial business rules
     */
    async addPayment(id, paymentData, receivedBy = null) {
        const pool = db.promise();
        const connection = await pool.getConnection();

        try {
            await connection.beginTransaction();

            // 1. Fetch invoice with row lock for update
            const [rows] = await connection.query(
                "SELECT * FROM invoices WHERE id = ? OR invoice_number = ? FOR UPDATE",
                [id, id]
            );

            if (rows.length === 0) {
                const err = new Error("Invoice not found");
                err.status = 404;
                throw err;
            }

            const invoice = rows[0];
            const currentBalance = Number(invoice.balance_amount) || 0;
            const currentPaid = Number(invoice.paid_amount) || 0;
            const totalAmount = Number(invoice.total_amount) || 0;
            const currentStatus = invoice.status;

            // 2. Validate Payment Rules
            if (currentStatus === "Cancelled") {
                const err = new Error("Cannot accept payments on a cancelled invoice.");
                err.status = 400;
                throw err;
            }

            if (currentStatus === "Paid" || currentBalance <= 0) {
                const err = new Error("This invoice is already fully paid. No further payments can be accepted.");
                err.status = 400;
                throw err;
            }

            const paymentAmount = Number(parseFloat(paymentData.amount).toFixed(2));
            if (isNaN(paymentAmount) || paymentAmount <= 0) {
                const err = new Error("Payment amount must be greater than zero.");
                err.status = 400;
                throw err;
            }

            if (paymentAmount > currentBalance) {
                const err = new Error(
                    `Payment amount ($${paymentAmount.toFixed(2)}) cannot exceed the outstanding balance ($${currentBalance.toFixed(2)}).`
                );
                err.status = 400;
                throw err;
            }

            // 3. Generate unique payment number
            let paymentNumber = paymentData.paymentNumber || paymentData.payment_number;
            if (!paymentNumber) {
                const [maxPay] = await connection.query("SELECT MAX(id) as maxId FROM payments");
                const nextPayNum = 500 + (maxPay[0].maxId || 0) + 1;
                paymentNumber = `PAY-${nextPayNum}`;
            }

            const paymentDate = formatDate(paymentData.paymentDate || paymentData.payment_date || paymentData.date || new Date());
            const paymentMethod = paymentData.paymentMethod || paymentData.payment_method || paymentData.method || "Credit Card";
            const transactionRef = paymentData.transactionReference || paymentData.transaction_reference || paymentData.reference || `TXN-${Math.floor(100000 + Math.random() * 900000)}`;
            const notes = paymentData.notes || "";

            // 4. Insert Payment record
            await connection.query(
                `INSERT INTO payments 
                (payment_number, invoice_id, patient_id, payment_date, amount, payment_method, transaction_reference, notes, received_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    paymentNumber,
                    invoice.id,
                    invoice.patient_id,
                    paymentDate,
                    paymentAmount,
                    paymentMethod,
                    transactionRef,
                    notes,
                    receivedBy
                ]
            );

            // 5. Update Invoice paid_amount, balance_amount and status atomically
            const newPaidAmount = Number((currentPaid + paymentAmount).toFixed(2));
            const newBalanceAmount = Number(Math.max(0, totalAmount - newPaidAmount).toFixed(2));
            const newStatus = newBalanceAmount === 0 ? "Paid" : "Partially Paid";

            await connection.query(
                `UPDATE invoices 
                SET paid_amount = ?, balance_amount = ?, status = ?
                WHERE id = ?`,
                [newPaidAmount, newBalanceAmount, newStatus, invoice.id]
            );

            await connection.commit();

            return {
                paymentId: paymentNumber,
                paymentNumber,
                invoiceId: invoice.invoice_number,
                amountPaid: paymentAmount,
                newPaidAmount,
                newBalance: newBalanceAmount,
                newStatus,
                payment: {
                    id: paymentNumber,
                    paymentNumber,
                    date: paymentDate,
                    amount: paymentAmount,
                    method: paymentMethod,
                    reference: transactionRef,
                    notes
                }
            };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },

    /**
     * Get payments for an invoice
     */
    async getInvoicePayments(id) {
        const invoice = await this.getInvoiceById(id);
        return invoice.payments;
    },

    /**
     * Get all payments across the EHR
     */
    async getAllPayments() {
        const pool = db.promise();
        const sql = `
            SELECT 
                p.*,
                i.invoice_number,
                i.total_amount AS invoice_total,
                CONCAT(pt.first_name, ' ', pt.last_name) AS patient_name
            FROM payments p
            JOIN invoices i ON p.invoice_id = i.id
            JOIN patients pt ON p.patient_id = pt.id
            ORDER BY p.payment_date DESC, p.id DESC
        `;

        const [rows] = await pool.query(sql);

        return rows.map(r => ({
            id: r.payment_number || String(r.id),
            dbId: r.id,
            paymentNumber: r.payment_number,
            payment_number: r.payment_number,
            invoiceId: r.invoice_number,
            invoiceNumber: r.invoice_number,
            patientId: r.patient_id,
            patientName: r.patient_name,
            invoiceTotal: Number(Number(r.invoice_total).toFixed(2)),
            date: formatDate(r.payment_date),
            paymentDate: formatDate(r.payment_date),
            amount: Number(Number(r.amount).toFixed(2)),
            method: r.payment_method,
            paymentMethod: r.payment_method,
            reference: r.transaction_reference || "",
            transactionReference: r.transaction_reference || "",
            notes: r.notes || "",
            createdAt: r.created_at
        }));
    }
};

module.exports = billingService;
