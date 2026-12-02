const reportService = require("../services/reportService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const getOverview = asyncHandler(async (req, res) => {
    const data = await reportService.getOverview();
    return sendSuccess(res, data, "Overview reports fetched successfully");
});

const getPatientRegistrationReport = asyncHandler(async (req, res) => {
    const data = await reportService.getPatientRegistrationReport();
    return sendSuccess(res, data, "Patient registration report fetched successfully");
});

const getAppointmentReport = asyncHandler(async (req, res) => {
    const { provider } = req.query;
    const data = await reportService.getAppointmentReport({ provider });
    return sendSuccess(res, data, "Appointment report fetched successfully");
});

const getAppointmentStatusReport = asyncHandler(async (req, res) => {
    const data = await reportService.getAppointmentStatusReport();
    return sendSuccess(res, data, "Appointment status report fetched successfully");
});

const getRevenueReport = asyncHandler(async (req, res) => {
    const data = await reportService.getRevenueReport();
    return sendSuccess(res, data, "Revenue report fetched successfully");
});

const getBillingReport = asyncHandler(async (req, res) => {
    const data = await reportService.getBillingReport();
    return sendSuccess(res, data, "Billing report fetched successfully");
});

const getOutstandingPaymentsReport = asyncHandler(async (req, res) => {
    const data = await reportService.getOutstandingPaymentsReport();
    return sendSuccess(res, data, "Outstanding payments report fetched successfully");
});

module.exports = {
    getOverview,
    getPatientRegistrationReport,
    getAppointmentReport,
    getAppointmentStatusReport,
    getRevenueReport,
    getBillingReport,
    getOutstandingPaymentsReport
};
