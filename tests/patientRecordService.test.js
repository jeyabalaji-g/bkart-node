jest.mock("../config/db",()=>({promise:jest.fn()}));
const db=require("../config/db");const service=require("../services/patientRecordService");
describe("patientRecordService",()=>{let query;beforeEach(()=>{query=jest.fn();db.promise.mockReturnValue({query});});
 test("checks a duplicate with bound name, DOB and phone values",async()=>{query.mockResolvedValueOnce([[{id:4}]]);await expect(service.findDuplicate({firstName:"Avery",lastName:"Bennett",dob:"1988-04-12",phone:"2025550101"})).resolves.toBe(true);expect(query.mock.calls[0][1]).toEqual(["avery bennett","1988-04-12","2025550101",null,null]);});
 test("returns paginated results",async()=>{query.mockResolvedValueOnce([[{total:1}]]).mockResolvedValueOnce([[{id:4,firstName:"Avery",lastName:"Bennett"}]]);const result=await service.list({search:"Avery",page:2,limit:5});expect(result.page).toBe(2);expect(result.items[0].patientNumber).toBe("PAT-4");expect(query.mock.calls[1][1].slice(-2)).toEqual([5,5]);expect(query.mock.calls[1][1].slice(0,4)).toEqual(["Active","%Avery%","%Avery%","%Avery%"]);});
});
