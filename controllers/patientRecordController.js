const patientRecordService = require("../services/patientRecordService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess, sendError } = require("../utils/apiResponse");

const list = asyncHandler(async (req, res) => sendSuccess(res, await patientRecordService.list(req.query), "Patients fetched successfully"));
const get = asyncHandler(async (req, res) => {
    const patient = await patientRecordService.getById(req.params.id);
    return patient ? sendSuccess(res, patient, "Patient fetched successfully") : sendError(res, "Patient not found", 404);
});
const create = asyncHandler(async (req, res) => sendSuccess(res, await patientRecordService.create(req.body), "Patient created successfully", 201));
const update = asyncHandler(async (req, res) => {
    const patient = await patientRecordService.update(req.params.id, req.body);
    return patient ? sendSuccess(res, patient, "Patient updated successfully") : sendError(res, "Patient not found", 404);
});
const deactivate = asyncHandler(async (req, res) => {
    const changed = await patientRecordService.deactivate(req.params.id);
    return changed ? sendSuccess(res, null, "Patient deactivated successfully") : sendError(res, "Patient not found or already inactive", 404);
});
module.exports = { list, get, create, update, deactivate };
