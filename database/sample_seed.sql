-- Optional sample rows for local development only. All names, contact details,
-- appointment data, and financial values below are fictional placeholders.
-- Requires database/schema.sql and an otherwise unused database.

USE bkart_ehr;

INSERT IGNORE INTO patients
    (id, first_name, last_name, dob, gender, phone, email, blood_group, address, status)
VALUES
    (9901, 'Alex', 'Example', '1990-01-15', 'Other', '+1-202-555-0101', 'alex.example@example.com', 'O+', '100 Example Street, Sample City', 'Active'),
    (9902, 'Casey', 'Sample', '1985-06-20', 'Other', '+1-202-555-0102', 'casey.sample@example.com', 'A+', '200 Sample Avenue, Sample City', 'Active');

INSERT IGNORE INTO appointments
    (id, appointment_number, patient_id, provider_name, department, appointment_date,
     start_time, end_time, appointment_type, status, reason_for_visit, notes)
VALUES
    (9901, 'DEMO-APT-9901', 9901, 'Dr. Example', 'General Medicine', '2026-01-15',
     '09:00', '09:30', 'Consultation', 'Scheduled', 'Routine sample appointment', 'Fictional seed record.');

INSERT IGNORE INTO invoices
    (id, invoice_number, patient_id, invoice_date, due_date, subtotal, tax_amount,
     total_amount, paid_amount, balance_amount, status, notes)
VALUES
    (9901, 'DEMO-INV-9901', 9901, '2026-01-15', '2026-01-29', 100.00, 0.00,
     100.00, 0.00, 100.00, 'Pending', 'Fictional sample invoice.');

INSERT IGNORE INTO invoice_items
    (id, invoice_id, service_code, description, quantity, unit_price, tax_rate, line_total)
VALUES
    (9901, 9901, 'DEMO-001', 'Sample consultation', 1, 100.00, 0.00, 100.00);

INSERT IGNORE INTO notifications
    (id, notification_code, category, title, message, is_read)
VALUES
    (9901, 'DEMO-NOTIF-9901', 'System', 'Sample notification', 'This is fictional development data.', FALSE);

INSERT IGNORE INTO practice_settings
    (id, practice_name, practice_email, phone, address, website, time_zone)
VALUES
    (9901, 'Example Demo Practice', 'office@example.com', '+1-202-555-0100',
     '100 Example Street, Sample City', 'https://example.com', 'UTC');
