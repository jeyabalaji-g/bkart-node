/**
 * Date and Time Utilities for Healthcare EHR Scheduling
 */

/**
 * Converts "HH:MM" (e.g. "09:30" or "9:30") to minutes from midnight
 * @param {string} timeStr 
 * @returns {number}
 */
const timeToMinutes = (timeStr) => {
    if (!timeStr) return 0;
    const parts = timeStr.trim().split(":");
    const hours = parseInt(parts[0], 10) || 0;
    const minutes = parseInt(parts[1], 10) || 0;
    return hours * 60 + minutes;
};

/**
 * Checks if two time intervals overlap on the same date:
 * Overlap condition: startA < endB AND endA > startB
 * @param {string} startA 
 * @param {string} endA 
 * @param {string} startB 
 * @param {string} endB 
 * @returns {boolean}
 */
const isTimeOverlapping = (startA, endA, startB, endB) => {
    const sA = timeToMinutes(startA);
    const eA = timeToMinutes(endA);
    const sB = timeToMinutes(startB);
    const eB = timeToMinutes(endB);
    return sA < eB && eA > sB;
};

/**
 * Formats a Date object or ISO string to YYYY-MM-DD
 * @param {Date|string} date 
 * @returns {string}
 */
const formatDate = (date) => {
    if (!date) return "";
    const d = new Date(date);
    if (isNaN(d.getTime())) return String(date);
    return d.toISOString().split("T")[0];
};

/**
 * Calculates patient age based on date of birth
 * @param {Date|string} dob 
 * @returns {number|null}
 */
const calculateAge = (dob) => {
    if (!dob) return null;
    const birthDate = new Date(dob);
    if (isNaN(birthDate.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        age--;
    }
    return age;
};

module.exports = {
    timeToMinutes,
    isTimeOverlapping,
    formatDate,
    calculateAge
};
