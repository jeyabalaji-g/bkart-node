-- Synthetic sample seed data for the BKart EHR demo. All identities and organization details are fictional.
-- Safe idempotency: Checks if rows exist before inserting

-- 1. Demo account required by the user_settings and notification_settings rows below.
-- The password is intentionally a non-usable dummy value for local demo data.
INSERT INTO users (id, name, email, password, role)
SELECT 1, 'Demo Administrator', 'admin@example.com', 'dummy-password', 'Staff'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE id = 1);

-- 2. Practice Settings
INSERT INTO practice_settings (id, practice_name, practice_email, phone, address, website, time_zone, license_number, tax_id)
SELECT 1, 'Example Demo Clinic', 'admin@example.com', '+1 (202) 555-0199', '100 Example Street, Sample City', 'https://example.com', 'UTC', 'DEMO-LICENSE-0001', 'DEMO-TAX-ID'
WHERE NOT EXISTS (SELECT 1 FROM practice_settings WHERE id = 1);

-- 3. User Settings for demo account (user_id = 1)
INSERT INTO user_settings (id, user_id, full_name, email, phone, role, specialty, department, bio)
SELECT 1, 1, 'Demo User', 'demo.user@example.com', '+1 (202) 555-0111', 'Example Administrator', 'Fictional Demo Specialty', 'Demo Department', 'Fictional profile for interface demonstrations.'
WHERE NOT EXISTS (SELECT 1 FROM user_settings WHERE user_id = 1);

-- 4. Appointment Settings
INSERT INTO appointment_settings (id, default_duration_minutes, buffer_time_minutes, working_days, start_time, end_time, allow_online_booking, max_daily_appointments)
SELECT 1, 30, 10, '["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]', '08:00', '18:00', TRUE, 24
WHERE NOT EXISTS (SELECT 1 FROM appointment_settings WHERE id = 1);

-- 5. Notification Settings
INSERT INTO notification_settings (id, user_id, appointment_reminders, billing_alerts, patient_check_in_alerts, system_announcements, email_notifications, sms_notifications, daily_digest_email)
SELECT 1, 1, TRUE, TRUE, TRUE, TRUE, TRUE, FALSE, TRUE
WHERE NOT EXISTS (SELECT 1 FROM notification_settings WHERE id = 1);

-- 6. Synthetic Seed Notifications
INSERT INTO notifications (notification_code, user_id, category, title, message, is_read, created_at)
SELECT 'NOTIF-1', 1, 'Appointment', 'New Appointment Scheduled', 'Patient booked with Dr. Jordan Sample for today at 09:00 AM.', FALSE, DATE_SUB(NOW(), INTERVAL 3 HOUR)
WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE notification_code = 'NOTIF-1');

INSERT INTO notifications (notification_code, user_id, category, title, message, is_read, created_at)
SELECT 'NOTIF-2', 1, 'Billing', 'Payment Received', 'Payment of $200.00 recorded for Invoice INV-2026-002.', FALSE, DATE_SUB(NOW(), INTERVAL 5 HOUR)
WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE notification_code = 'NOTIF-2');

INSERT INTO notifications (notification_code, user_id, category, title, message, is_read, created_at)
SELECT 'NOTIF-3', 1, 'Patient', 'Patient Checked In', 'Patient checked in for Cardiology consultation.', FALSE, DATE_SUB(NOW(), INTERVAL 1 HOUR)
WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE notification_code = 'NOTIF-3');

INSERT INTO notifications (notification_code, user_id, category, title, message, is_read, created_at)
SELECT 'NOTIF-4', 1, 'Billing', 'Invoice Overdue Notice', 'Invoice INV-2026-004 is now over 30 days overdue ($450.00).', FALSE, DATE_SUB(NOW(), INTERVAL 1 DAY)
WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE notification_code = 'NOTIF-4');

INSERT INTO notifications (notification_code, user_id, category, title, message, is_read, created_at)
SELECT 'NOTIF-5', 1, 'System', 'System Maintenance Scheduled', 'Routine cloud EHR backup scheduled for Sunday at 02:00 AM UTC.', TRUE, DATE_SUB(NOW(), INTERVAL 2 DAY)
WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE notification_code = 'NOTIF-5');
