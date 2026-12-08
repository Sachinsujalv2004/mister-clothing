import {beforeEach,describe,expect,it,vi} from "vitest";
const {send}=vi.hoisted(()=>({send:vi.fn()}));
vi.mock("@/aws/dynamo/client",()=>({dynamo:()=>({send})}));
vi.mock("@/config/env",()=>({parseEnv:()=>({G2W_IDENTITIES_TABLE:"identities",G2W_WORKSPACES_TABLE:"workspaces"})}));
import {deleteTeamUser,updateTeamUser,loadSession} from "./identity";
const actor={workspaceId:"w",userId:"manager",role:"manager" as const};
const target={pk:"USER#sales",sk:"PROFILE",userId:"sales",workspaceId:"w",username:"sales",displayName:"Sales Person",role:"salesperson",passwordHash:"private-hash",disabled:false,sessionRevision:1};
function seed(user=target,ownerUserId="owner"){send.mockResolvedValueOnce({Item:user}).mockResolvedValueOnce({Item:{ownerUserId}}).mockResolvedValueOnce({});}
beforeEach(()=>send.mockReset());
describe("protected team account management",()=>{
 it.each(["manager","owner"] as const)("never lets %s delete the owner",async role=>{
  seed({...target,userId:"owner",username:"milan",role:"owner"});
  await expect(deleteTeamUser({...actor,role},"owner")).rejects.toThrow(/owner account is protected/);
  expect(send).toHaveBeenCalledTimes(2);
 });
 it("protects the recorded owner even if role metadata is incorrect",async()=>{
  seed({...target,userId:"owner",role:"manager"});
  await expect(deleteTeamUser(actor,"owner")).rejects.toThrow(/owner account is protected/);
  expect(send).toHaveBeenCalledTimes(2);
 });
 it("rejects cross-workspace deletion",async()=>{
  seed({...target,workspaceId:"other"});await expect(deleteTeamUser(actor,"sales")).rejects.toThrow("User not found");expect(send).toHaveBeenCalledTimes(2);
 });
 it("rejects salesperson mutations before reading private accounts",async()=>{
  await expect(deleteTeamUser({...actor,role:"salesperson"},"sales")).rejects.toThrow("Forbidden");expect(send).not.toHaveBeenCalled();
 });
 it("atomically removes a team member and revokes their sessions",async()=>{
  seed();await deleteTeamUser(actor,"sales");const writes=send.mock.calls[2][0].input.TransactItems;
  expect(writes).toHaveLength(4);
  expect(writes[0].ConditionCheck).toMatchObject({Key:{pk:"WORKSPACE#w",sk:"PROFILE"},ExpressionAttributeValues:{":target":"sales"}});
  expect(writes[1].Update.ExpressionAttributeValues).toMatchObject({":disabled":true,":revision":1,":owner":"owner"});
  expect(writes[1].Update.UpdateExpression).toContain("sessionRevision=sessionRevision+:one");
  expect(writes[2].Delete.Key).toEqual({pk:"WORKSPACE#w",sk:"MEMBER#sales"});
  expect(writes[3].Delete.Key).toEqual({pk:"USERNAME#sales",sk:"IDENTITY"});
  send.mockResolvedValueOnce({Item:{userId:"sales",sessionRevision:1,expiresAt:"2999-01-01T00:00:00.000Z"}}).mockResolvedValueOnce({Item:{...target,disabled:true,sessionRevision:2}});
  expect(await loadSession("old-token")).toBeNull();
 });
 it("updates non-owner roles and usernames atomically without returning password hashes",async()=>{
  seed();const result=await updateTeamUser(actor,"sales",{username:"new-sales",displayName:"Updated Name",role:"manager"});
  const writes=send.mock.calls[2][0].input.TransactItems,profile=writes[1].Put.Item;
  expect(profile).toMatchObject({username:"new-sales",displayName:"Updated Name",role:"manager",sessionRevision:2,passwordHash:"private-hash"});
  expect(writes[3].Put.ConditionExpression).toBe("attribute_not_exists(pk)");
  expect(writes[4].Delete.Key).toEqual({pk:"USERNAME#sales",sk:"IDENTITY"});
  expect(JSON.stringify(result)).not.toContain("private-hash");
  send.mockResolvedValueOnce({Item:{userId:"sales",sessionRevision:1,expiresAt:"2999-01-01T00:00:00.000Z"}}).mockResolvedValueOnce({Item:profile});
  expect(await loadSession("old-token")).toBeNull();
 });
 it("refuses creating another owner through account updates",async()=>{
  await expect(updateTeamUser(actor,"sales",{username:"sales",displayName:"Name",role:"owner" as never})).rejects.toThrow();expect(send).not.toHaveBeenCalled();
 });
});
