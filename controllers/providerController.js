const providerService = require("../services/providerService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess, sendError } = require("../utils/apiResponse");

const getProviders = asyncHandler(async (req, res) => sendSuccess(res, await providerService.list(req.query), "Providers fetched successfully"));
const getProvider = asyncHandler(async (req, res) => {
    const result = await providerService.getById(req.params.id);
    return result ? sendSuccess(res, result, "Provider fetched successfully") : sendError(res, "Provider not found", 404);
});
const createProvider = asyncHandler(async (req, res) => sendSuccess(res, await providerService.create(req.body), "Provider created successfully", 201));
const updateProvider = asyncHandler(async (req, res) => {
    const result = await providerService.update(req.params.id, req.body);
    return result ? sendSuccess(res, result, "Provider updated successfully") : sendError(res, "Provider not found", 404);
});
const deactivateProvider = asyncHandler(async (req, res) => {
    const changed = await providerService.deactivate(req.params.id);
    return changed ? sendSuccess(res, null, "Provider deactivated successfully") : sendError(res, "Provider not found or already inactive", 404);
});
module.exports = { getProviders, getProvider, createProvider, updateProvider, deactivateProvider };
