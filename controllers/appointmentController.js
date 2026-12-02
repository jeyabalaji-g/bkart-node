const appointmentService = require("../services/appointmentService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess, sendError } = require("../utils/apiResponse");

const getAppointments = asyncHandler(async (req, res) => {
    const {
        page = 1,
        limit = 10,
        search = "",
        provider = "",
        status = "",
        type = "",
        startDate = "",
        endDate = ""
    } = req.query;

    const result = await appointmentService.getAppointments({
        page,
        limit,
        search,
        provider,
        status,
        type,
        startDate,
        endDate
    });

    return sendSuccess(res, result, "Appointments fetched successfully");
});

const getCalendarAppointments = asyncHandler(async (req, res) => {
    const { startDate, endDate, provider, status, type, search, patientId } = req.query;
    const result = await appointmentService.getCalendarAppointments({
        startDate,
        endDate,
        provider,
        status,
        type,
        search,
        patientId
    });

    return sendSuccess(res, result, "Calendar appointments fetched successfully");
});

const getAppointmentById = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const result = await appointmentService.getAppointmentById(id);
    return sendSuccess(res, result, "Appointment details fetched successfully");
});

const createAppointment = asyncHandler(async (req, res) => {
    const userId = req.user?.id || null;
    const result = await appointmentService.createAppointment(req.body, userId);
    return sendSuccess(res, result, "Appointment scheduled successfully", 201);
});

const updateAppointment = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const result = await appointmentService.updateAppointment(id, req.body);
    return sendSuccess(res, result, "Appointment updated successfully");
});

const patchStatus = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    if (!status) {
        return sendError(res, "Status is required", 400);
    }
    const result = await appointmentService.patchStatus(id, status);
    return sendSuccess(res, result, `Appointment status updated to ${status}`);
});

const deleteAppointment = asyncHandler(async (req, res) => {
    const { id } = req.params;
    await appointmentService.deleteAppointment(id);
    return sendSuccess(res, null, "Appointment deleted successfully");
});

module.exports = {
    getAppointments,
    getCalendarAppointments,
    getAppointmentById,
    createAppointment,
    updateAppointment,
    patchStatus,
    deleteAppointment
};
