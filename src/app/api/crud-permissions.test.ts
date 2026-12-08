import {beforeEach,describe,expect,it,vi} from "vitest";
const {requireSession,archiveStock,updateStock,archiveCatalogue,updateCatalogue,deleteTeamUser,updateTeamUser}=vi.hoisted(()=>({requireSession:vi.fn(),archiveStock:vi.fn(),updateStock:vi.fn(),archiveCatalogue:vi.fn(),updateCatalogue:vi.fn(),deleteTeamUser:vi.fn(),updateTeamUser:vi.fn()}));
vi.mock("@/auth/session",()=>({requireSession}));
vi.mock("@/repositories/inventory",()=>({archiveStock,updateStock,getStock:vi.fn()}));
vi.mock("@/repositories/catalogues",()=>({archiveCatalogue,updateCatalogue,getCatalogue:vi.fn()}));
vi.mock("@/repositories/identity",()=>({deleteTeamUser,updateTeamUser}));
vi.mock("@/repositories/audit",()=>({writeAudit:vi.fn()}));
vi.mock("@/security/rate-limit",()=>({consumeRateLimit:vi.fn()}));
import {DELETE as deleteStock,PATCH as editStock} from "./stock/[itemId]/route";
import {DELETE as deleteCatalogue,PATCH as editCatalogue} from "./catalogues/[catalogueId]/route";
import {DELETE as deleteUser,PATCH as editUser} from "./users/[userId]/route";
const stock={params:Promise.resolve({itemId:"stock"})},catalogue={params:Promise.resolve({catalogueId:"catalogue"})},user={params:Promise.resolve({userId:"target"})};
const request=(method:string,body:unknown={})=>new Request("https://app.example/api/resource",{method,headers:{origin:"https://app.example","content-type":"application/json"},body:JSON.stringify(body)});
beforeEach(()=>{vi.resetAllMocks();requireSession.mockResolvedValue({userId:"actor",workspaceId:"workspace",role:"salesperson"});});
describe("CRUD authorization",()=>{
 it("keeps salespeople read-only for stock, catalogues and users",async()=>{
  const responses=await Promise.all([deleteStock(request("DELETE",{expectedVersion:1}),stock),editStock(request("PATCH"),stock),deleteCatalogue(request("DELETE",{expectedRevision:1}),catalogue),editCatalogue(request("PATCH"),catalogue),deleteUser(request("DELETE"),user),editUser(request("PATCH"),user)]);
  expect(responses.map(response=>response.status)).toEqual([403,403,403,403,403,403]);
  for(const mutation of [archiveStock,updateStock,archiveCatalogue,updateCatalogue,deleteTeamUser,updateTeamUser])expect(mutation).not.toHaveBeenCalled();
 });
 it.each(["owner","manager"])("allows %s deletion within the authenticated workspace",async role=>{
  const actor={userId:"actor",workspaceId:"workspace",role};requireSession.mockResolvedValue(actor);
  expect((await deleteStock(request("DELETE",{expectedVersion:2,workspaceId:"other"}),stock)).status).toBe(200);
  expect((await deleteCatalogue(request("DELETE",{expectedRevision:3,workspaceId:"other"}),catalogue)).status).toBe(200);
  expect((await deleteUser(request("DELETE"),user)).status).toBe(200);
  expect(archiveStock).toHaveBeenCalledWith("workspace","stock",2);expect(archiveCatalogue).toHaveBeenCalledWith("workspace","catalogue",3);expect(deleteTeamUser).toHaveBeenCalledWith(actor,"target");
 });
 it("rejects attempts to assign the protected owner role",async()=>{
  requireSession.mockResolvedValue({userId:"actor",workspaceId:"workspace",role:"manager"});
  expect((await editUser(request("PATCH",{username:"user",displayName:"User",role:"owner"}),user)).status).toBe(400);expect(updateTeamUser).not.toHaveBeenCalled();
 });
 it("requires a current catalogue revision before deletion",async()=>{
  requireSession.mockResolvedValue({userId:"actor",workspaceId:"workspace",role:"owner"});
  expect((await deleteCatalogue(request("DELETE",{}),catalogue)).status).toBe(400);expect(archiveCatalogue).not.toHaveBeenCalled();
 });
});
