jest.mock("dotenv", () => ({ config: jest.fn() }));
jest.mock("../config/db", () => ({ query: jest.fn(), promise: jest.fn() }));
const request = require("supertest");
const db = require("../config/db");
const app = require("../server");
describe("inactive login", () => {
  test("refuses an inactive user before password verification", async () => {
    db.query.mockImplementation((sql, values, callback) => callback(null, [{ id: 9, email: "inactive@example.invalid", status: "inactive" }]));
    const response = await request(app).post("/api/auth/login").send({ email: "inactive@example.invalid", password: "fictional-password" });
    expect(response.status).toBe(403);
    expect(response.body.message).toMatch(/account is inactive/i);
  });
});
