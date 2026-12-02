const settingsService = require("../services/settingsService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const getPracticeSettings = asyncHandler(async (req, res) => {
    const data = await settingsService.getPracticeSettings();
    return sendSuccess(res, data, "Practice settings fetched successfully");
});

const updatePracticeSettings = asyncHandler(async (req, res) => {
    const data = await settingsService.updatePracticeSettings(req.body);
    return sendSuccess(res, data, "Practice settings updated successfully");
});

const getProfileSettings = asyncHandler(async (req, res) => {
    const userId = req.user?.id || 1;
    const data = await settingsService.getProfileSettings(userId);
    return sendSuccess(res, data, "Profile settings fetched successfully");
});

const updateProfileSettings = asyncHandler(async (req, res) => {
    const userId = req.user?.id || 1;
    const data = await settingsService.updateProfileSettings(userId, req.body);
    return sendSuccess(res, data, "Profile updated successfully");
});

const getAppointmentSettings = asyncHandler(async (req, res) => {
    const data = await settingsService.getAppointmentSettings();
    return sendSuccess(res, data, "Appointment settings fetched successfully");
});

const updateAppointmentSettings = asyncHandler(async (req, res) => {
    const data = await settingsService.updateAppointmentSettings(req.body);
    return sendSuccess(res, data, "Appointment scheduling settings saved successfully");
});

const getNotificationSettings = asyncHandler(async (req, res) => {
    const userId = req.user?.id || 1;
    const data = await settingsService.getNotificationSettings(userId);
    return sendSuccess(res, data, "Notification settings fetched successfully");
});

const updateNotificationSettings = asyncHandler(async (req, res) => {
    const userId = req.user?.id || 1;
    const data = await settingsService.updateNotificationSettings(userId, req.body);
    return sendSuccess(res, data, "Notification settings updated successfully");
});

const changePassword = asyncHandler(async (req, res) => {
    const userId = req.user?.id || 1;
    const { currentPassword, newPassword } = req.body;
    await settingsService.changePassword(userId, currentPassword, newPassword);
    return sendSuccess(res, null, "Password updated successfully");
});

module.exports = {
    getPracticeSettings,
    updatePracticeSettings,
    getProfileSettings,
    updateProfileSettings,
    getAppointmentSettings,
    updateAppointmentSettings,
    getNotificationSettings,
    updateNotificationSettings,
    changePassword
};
