jest.mock("dotenv", () => ({ config: jest.fn() }));
jest.mock("../config/db", () => ({ promise: jest.fn() }));
const jwt = require("jsonwebtoken");
const request = require("supertest");
const db = require("../config/db");
const app = require("../server");
describe("patient records API", () => {
  let query; let token;
  beforeEach(() => { process.env.JWT_SECRET="patient-test-secret"; token=jwt.sign({id:7,role:"Admin"},process.env.JWT_SECRET); query=jest.fn(); db.promise.mockReturnValue({query}); query.mockResolvedValueOnce([[{status:"active"}]]); });
  test("validates before querying patient data", async()=>{const response=await request(app).post("/api/patient-records").set("Authorization",`Bearer ${token}`).send({firstName:"",lastName:"Bennett",phone:"bad",dob:"2099-01-01"});expect(response.status).toBe(400);expect(response.body.errors.join(" ")).toMatch(/firstName|phone|future/);expect(query).toHaveBeenCalledTimes(1);});
  test("searches using parameterized name, phone and patient number filters",async()=>{query.mockResolvedValueOnce([[{total:0}]]).mockResolvedValueOnce([[]]);const response=await request(app).get("/api/patient-records").query({search:"PAT-45",page:1,limit:10}).set("Authorization",`Bearer ${token}`);expect(response.status).toBe(200);expect(query.mock.calls[1][0]).toContain("CAST(id AS CHAR) LIKE ?");expect(query.mock.calls[1][1]).toContain("%45%");});
  test("returns 409 for a duplicate patient",async()=>{query.mockResolvedValueOnce([[{id:12}]]);const response=await request(app).post("/api/patient-records").set("Authorization",`Bearer ${token}`).send({firstName:"Avery",lastName:"Bennett",dob:"1988-04-12",phone:"+12025550101"});expect(response.status).toBe(409);expect(response.body.message).toMatch(/same name, date of birth, and phone/);});
});
