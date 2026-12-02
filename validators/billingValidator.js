const validateInvoice = (data) => {
    const errors = [];

    const patientId = data.patientId || data.patient_id;
    if (!patientId) {
        errors.push("patientId is required");
    }

    const invoiceDate = data.invoiceDate || data.invoice_date;
    if (!invoiceDate) {
        errors.push("invoice_date is required");
    }

    const dueDate = data.dueDate || data.due_date;
    if (!dueDate) {
        errors.push("due_date is required");
    }

    const items = data.items;
    if (!items || !Array.isArray(items) || items.length === 0) {
        errors.push("At least one invoice line item is required");
    } else {
        items.forEach((item, index) => {
            if (!item.description || item.description.trim() === "") {
                errors.push(`Item #${index + 1}: description is required`);
            }
            if (item.quantity === undefined || Number(item.quantity) <= 0) {
                errors.push(`Item #${index + 1}: quantity must be greater than zero`);
            }
            if (item.unitPrice === undefined && item.unit_price === undefined) {
                errors.push(`Item #${index + 1}: unit price is required`);
            } else {
                const price = Number(item.unitPrice !== undefined ? item.unitPrice : item.unit_price);
                if (isNaN(price) || price < 0) {
                    errors.push(`Item #${index + 1}: unit price cannot be negative`);
                }
            }
        });
    }

    return errors;
};

const validatePayment = (data) => {
    const errors = [];

    const amount = Number(data.amount);
    if (isNaN(amount) || amount <= 0) {
        errors.push("Payment amount must be a positive number greater than 0");
    }

    const method = data.paymentMethod || data.payment_method || data.method;
    if (!method) {
        errors.push("Payment method is required");
    }

    return errors;
};

module.exports = {
    validateInvoice,
    validatePayment
};
