const notificationService = require("../services/notificationService");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const getNotifications = asyncHandler(async (req, res) => {
    const { page = 1, limit = 20, category = "", unreadOnly = false } = req.query;
    const userId = req.user?.id || null;
    const result = await notificationService.getNotifications({ page, limit, category, unreadOnly, userId });
    return sendSuccess(res, result, "Notifications fetched successfully");
});

const getUnreadCount = asyncHandler(async (req, res) => {
    const userId = req.user?.id || null;
    const result = await notificationService.getUnreadCount(userId);
    return sendSuccess(res, result, "Unread notification count fetched");
});

const markAsRead = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const result = await notificationService.markAsRead(id);
    return sendSuccess(res, result, "Notification marked as read");
});

const markAllAsRead = asyncHandler(async (req, res) => {
    const userId = req.user?.id || null;
    const result = await notificationService.markAllAsRead(userId);
    return sendSuccess(res, result, "All notifications marked as read");
});

module.exports = {
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead
};
