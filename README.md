# BKart EHR Backend API

A Node.js and Express REST API for a fictional electronic health record (EHR) demo. It provides endpoints for authentication, patient records, appointments, billing, reports, practice and user settings, and notifications. The repository includes a MySQL schema and synthetic development seed data.

## Tech stack

- Node.js and Express 5
- MySQL with `mysql2`
- JWT authentication with `jsonwebtoken`
- `bcrypt` for password verification and updates
- `dotenv` for environment configuration

## Features

- JWT-protected API routes and a public login endpoint
- Patient record CRUD operations, including compatibility aliases
- Appointment scheduling, calendar listing, and status updates
- Invoice management and invoice payments
- Patient, appointment, revenue, and billing reports
- Practice, profile, appointment, notification, and security settings
- Notification listing, unread counts, and read-state updates
- Central error and not-found middleware

## Project structure

```text
config/          Environment and MySQL configuration
controllers/     HTTP request handlers
database/        MySQL schema, migration, initialization, and seed SQL
middleware/      Authentication, validation, and error middleware
routes/          Express route definitions
services/        Database and business operations
utils/           JWT, response, async, and date helpers
validators/      Request validation rules
server.js        Express app setup and server entry point
test_backend.js  API integration test script
```

## Setup

Requirements: Node.js, npm, and MySQL.

1. Create a MySQL database and tables from the schema. The script creates and selects `bkart_ehr`:

   ```sh
   mysql -u root -p < database/schema.sql
   ```

2. Load the synthetic demo settings and account rows:

   ```sh
   mysql -u root -p bkart_ehr < database/seeds/001_seed_ehr_data.sql
   ```

   Optional additional synthetic patients and related sample rows are available in `database/sample_seed.sql`.

3. Copy `.env.example` to `.env` and set your local MySQL connection values and a unique JWT secret. On Windows PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Install dependencies and start the API:

   ```sh
   npm install
   npm start
   ```

By default the server listens on port `5000`. `GET /` returns a root status response and `GET /api/health` returns API health status.

## Environment variables

| Variable | Purpose | Example placeholder |
| --- | --- | --- |
| `PORT` | HTTP port | `5000` |
| `NODE_ENV` | Runtime mode | `development` |
| `CLIENT_URL` | Allowed frontend origin | `http://localhost:5173` |
| `DB_HOST` | MySQL host | `localhost` |
| `DB_PORT` | MySQL port | `3306` |
| `DB_USER` | MySQL user | `your_mysql_user` |
| `DB_PASSWORD` | MySQL password | `replace_with_your_mysql_password` |
| `DB_NAME` | Database name | `bkart_ehr` |
| `JWT_SECRET` | JWT signing secret | `replace_with_a_long_random_secret` |
| `JWT_EXPIRES_IN` | JWT lifetime | `1d` |

`.env` and `node_modules/` are excluded by `.gitignore`. Use your own local credentials in `.env`; `.env.example` contains placeholders.

## API endpoints

Unless stated otherwise, endpoints below require a bearer token. Login and logout are public. Request and response bodies are JSON.

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/` | Root service status (public) |
| GET | `/api/health` | API health check (public) |
| POST | `/api/auth/login` | Authenticate and return a JWT (public) |
| POST | `/api/auth/logout` | Logout endpoint |
| GET | `/api/auth/me` | Get the current authenticated user |
| GET | `/api/patients` | List patients |
| GET | `/api/patients/all` | List patients with pagination |
| GET | `/api/patients/byid/:id` | Get a patient by ID (compatibility route) |
| GET | `/api/patients/:id` | Get a patient by ID |
| POST | `/api/patients/add` | Create a patient (compatibility route) |
| POST | `/api/patients` | Create a patient |
| POST | `/api/patients/update/:id` | Update a patient (compatibility route) |
| PUT | `/api/patients/:id` | Update a patient |
| DELETE | `/api/patients/delete/:id` | Delete a patient (compatibility route) |
| DELETE | `/api/patients/:id` | Delete a patient |
| GET | `/api/appointments` | List appointments |
| GET | `/api/appointments/calendar` | List appointments for calendar view |
| GET | `/api/appointments/:id` | Get an appointment |
| POST | `/api/appointments` | Create an appointment |
| PUT | `/api/appointments/:id` | Update an appointment |
| PATCH | `/api/appointments/:id/status` | Change appointment status |
| DELETE | `/api/appointments/:id` | Delete an appointment |
| GET | `/api/billing/payments` | List payments |
| GET | `/api/billing/invoices` | List invoices |
| POST | `/api/billing/invoices` | Create an invoice |
| GET | `/api/billing/invoices/:id` | Get an invoice |
| PUT | `/api/billing/invoices/:id` | Update an invoice |
| PATCH | `/api/billing/invoices/:id/status` | Change invoice status |
| DELETE | `/api/billing/invoices/:id` | Delete an invoice |
| GET | `/api/billing/invoices/:id/payments` | List payments for an invoice |
| POST | `/api/billing/invoices/:id/payments` | Record a payment for an invoice |
| GET | `/api/reports/overview` | Get overview metrics |
| GET | `/api/reports/patients` | Get patient registration report |
| GET | `/api/reports/appointments` | Get appointment report |
| GET | `/api/reports/appointments/status` | Get appointment status report |
| GET | `/api/reports/revenue` | Get revenue report |
| GET | `/api/reports/billing` | Get billing report |
| GET | `/api/reports/outstanding-payments` | Get outstanding payments report |
| GET | `/api/settings/practice` | Read practice settings |
| PUT | `/api/settings/practice` | Update practice settings |
| GET | `/api/settings/profile` | Read user profile settings |
| PUT | `/api/settings/profile` | Update user profile settings |
| GET | `/api/settings/appointments` | Read appointment settings |
| PUT | `/api/settings/appointments` | Update appointment settings |
| GET | `/api/settings/notifications` | Read notification settings |
| PUT | `/api/settings/notifications` | Update notification settings |
| POST | `/api/settings/security/change-password` | Change the current user's password |
| GET | `/api/notifications` | List notifications |
| GET | `/api/notifications/unread-count` | Get unread notification count |
| PATCH | `/api/notifications/read-all` | Mark all notifications as read |
| PATCH | `/api/notifications/:id/read` | Mark a notification as read |

## Development

`npm run dev` starts the server with nodemon. `npm test` runs `test_backend.js` against the configured database and API; it creates and deletes test records, so use a disposable development database.

# Dashboard summary

`GET /api/dashboard/summary` returns the BKart dashboard KPIs, today's schedule, recent patients, upcoming appointments, billing and appointment status summaries, alerts, and recent activity. A JWT bearer token is required. Optional query parameters are `range` (`today`, `7days`, or `30days`; defaults to `today`) and `provider` (provider name, up to 150 characters). Invalid query parameters return `400` in the standard `{ success, message, errors }` format; successful responses use `{ success, message, data }` through the existing `apiResponse` utility.

The dashboard service uses parameterized MySQL queries against the existing `patients`, `appointments`, `invoices`, and `audit_logs` tables. Existing appointment date and invoice date/status indexes support the main date-filtered reads. For larger tables, consider adding `INDEX idx_patients_created_at (created_at)` for recent patient/monthly registration queries and `INDEX idx_appointments_provider_date (provider_name, appointment_date)` for provider-filtered schedule reads. No schema change is required for this endpoint.

Dashboard tests run separately from the existing backend script: `npm run test:unit`. Jest and Supertest are development dependencies; tests mock dotenv and the database pool and do not connect to MySQL. The existing `npm test` command remains `node test_backend.js`.

## Calendar appointment API

All calendar endpoints require JWT authentication. `GET /api/appointments/calendar` accepts `startDate`, `endDate`, `provider`, `status`, `type`, `search`, and `patientId`; it returns only matching appointments in ascending schedule order. `GET /api/providers` returns paginated user-backed providers with status/search filters. Only active provider-role users are included by default for new-booking dropdowns. Existing appointments retain their stored provider name, so historical appointments remain readable after deactivation.

Appointment creation and updates validate input. The update validator permits partial payloads while checking supplied fields and the merged time range. Conflicts return HTTP 409 with the provider and conflicting time window. Create/update acquire MySQL named locks for the provider/date (using provider ID when present and a normalized name otherwise), then check and write in a transaction on the same checked-out connection. Locks and the connection are released in `finally`; the lock wait is limited to three seconds. No schema migration is needed.

Run the isolated calendar/provider tests with `npm run test:unit -- --runInBand`. The Jest/Supertest tests mock dotenv and the database pool; they do not use MySQL. Keep `npm test` for the existing database-backed `test_backend.js` script.

## Patient records and provider administration

The protected `/api/patient-records` endpoints provide paginated search, patient profile reads, create/update, and soft deactivation (`PATCH /:id/deactivate`). Duplicate name/date-of-birth/phone records return `409`. The protected `/api/providers` endpoints provide paginated search/status filters, provider CRUD, and soft deactivation. Provider writes require an `Admin` or `Administrator` JWT role; provider passwords are hashed with bcrypt and never included in responses. Provider contacts and specialties are stored in `user_settings`.

Run `database/migrations/002_add_user_status.sql` yourself before using inactive-account checks. It adds `users.status VARCHAR(16) NOT NULL DEFAULT 'active'` only when absent, preserving existing accounts as active. The standalone `database/schema.sql` includes the same column for new databases. Rollback is documented in the migration comment. No migration is run by the application.

The checked-in schema default role is `Staff`; the fictional seed account `admin@example.com` is assigned `Admin`, and provider roles accepted by the new provider flow are `Provider`, `Doctor`, `Physician`, and `Clinician`. The live database role values and current login role were not queried. To grant administrator access to one chosen account, run this yourself after confirming the email:

```sql
UPDATE users SET role = 'Admin' WHERE email = 'your.login@example.com';
```

The new Patients UI uses `/patients`, `/patients/new`, `/patients/:id`, and `/patients/:id/edit`. The preserved legacy list is available at `/patients-legacy`; its singular add/detail routes remain available. The isolated Jest/Supertest suite runs with `npm run test:unit -- --runInBand`; tests mock the database and do not read or write MySQL. `npm test` remains unchanged and runs `test_backend.js`.

Before debugging deployment-specific SQL, run `npm run check:schema`. It reports the MySQL server version and any missing tables/columns required by dashboard, calendar, provider, patient-record, and authentication queries. It issues only `SELECT` statements against `INFORMATION_SCHEMA` and does not modify the database. The checker uses the backend's configured connection when you run it; it was not run as part of this change.

Run `npm run diagnose` to perform read-only smoke checks for the dashboard, calendar range, providers, patients, and auth status, plus distinct patient/user status and role values and patient/user/appointment table counts. Each check is isolated and prints `OK` with a row count or an error with the failed SQL. It refuses to run any non-`SELECT` through its diagnostic query wrapper. This command uses the backend's configured DB connection and was not run here.

Schema compatibility fixes: patient-record reads no longer select `patients.updated_at`; provider role filters now bind each role explicitly, use simple bound status/search patterns, and pass integer page bounds through mysql2's promise `query` API. Dashboard queries now use the promise pool, and missing aggregate/list rows map to zero values or empty arrays. No `003` migration was added because the reported patient column can be avoided. The real table definitions/version were not present in the request, so validate the remaining required columns with the checker before treating deployment compatibility as confirmed.

Recommended index for larger installations: `CREATE INDEX idx_users_role_status ON users (role, status);` to support provider lookup and status filtering. Existing patient name/status indexes support common listing paths; no index change is required for correctness.
