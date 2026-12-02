const billingService = require("../services/billingService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess, sendError } = require("../utils/apiResponse");

const getInvoices = asyncHandler(async (req, res) => {
    const {
        page = 1,
        limit = 10,
        search = "",
        status = "",
        patientId = "",
        startDate = "",
        endDate = ""
    } = req.query;

    const result = await billingService.getInvoices({
        page,
        limit,
        search,
        status,
        patientId,
        startDate,
        endDate
    });

    return sendSuccess(res, result, "Invoices fetched successfully");
});

const getInvoiceById = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const result = await billingService.getInvoiceById(id);
    return sendSuccess(res, result, "Invoice details fetched successfully");
});

const createInvoice = asyncHandler(async (req, res) => {
    const userId = req.user?.id || null;
    const result = await billingService.createInvoice(req.body, userId);
    return sendSuccess(res, result, "Invoice created successfully", 201);
});

const updateInvoice = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const result = await billingService.updateInvoice(id, req.body);
    return sendSuccess(res, result, "Invoice updated successfully");
});

const patchStatus = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    if (!status) {
        return sendError(res, "Status is required", 400);
    }
    const result = await billingService.patchStatus(id, status);
    return sendSuccess(res, result, `Invoice status updated to ${status}`);
});

const deleteInvoice = asyncHandler(async (req, res) => {
    const { id } = req.params;
    await billingService.deleteInvoice(id);
    return sendSuccess(res, null, "Invoice deleted successfully");
});

const addPayment = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const userId = req.user?.id || null;
    const result = await billingService.addPayment(id, req.body, userId);
    return sendSuccess(res, result, "Payment recorded successfully", 201);
});

const getInvoicePayments = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const result = await billingService.getInvoicePayments(id);
    return sendSuccess(res, result, "Invoice payments fetched successfully");
});

const getAllPayments = asyncHandler(async (req, res) => {
    const result = await billingService.getAllPayments();
    return sendSuccess(res, result, "All payments fetched successfully");
});

module.exports = {
    getInvoices,
    getInvoiceById,
    createInvoice,
    updateInvoice,
    patchStatus,
    deleteInvoice,
    addPayment,
    getInvoicePayments,
    getAllPayments
};
