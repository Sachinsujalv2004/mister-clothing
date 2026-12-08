import {beforeEach,describe,expect,it,vi} from "vitest";
const {send}=vi.hoisted(()=>({send:vi.fn()}));
vi.mock("@/aws/dynamo/client",()=>({dynamo:()=>({send})}));
vi.mock("@/config/env",()=>({parseEnv:()=>({G2W_WORKSPACES_TABLE:"workspaces"})}));
import {reserveUpload,uploadReservationUpdate} from "./uploads";
const MAX=5*1024*1024*1024;
describe("workspace upload reservations",()=>{
  beforeEach(()=>send.mockReset());
  it("never uses arithmetic in a condition expression",()=>{
    const update=uploadReservationUpdate(2048);
    expect(update.ConditionExpression).not.toMatch(/[+\-]/);
  });
  it("guards both counters read before reserving storage",()=>{
    const update=uploadReservationUpdate(2048,{imageBytes:4096,reservedImageBytes:1024});
    expect(update.ConditionExpression).toContain("imageBytes = :expectedImageBytes");
    expect(update.ConditionExpression).toContain("reservedImageBytes = :expectedReservedBytes");
    expect(update.ExpressionAttributeValues).toMatchObject({":expectedImageBytes":4096,":expectedReservedBytes":1024});
  });
  it("accepts an upload that exactly fills the remaining space",()=>{
    expect(()=>uploadReservationUpdate(2048,{imageBytes:MAX-3072,reservedImageBytes:1024})).not.toThrow();
  });
  it("rejects an upload exceeding the combined stored and reserved quota",()=>{
    expect(()=>uploadReservationUpdate(2049,{imageBytes:MAX-3072,reservedImageBytes:1024})).toThrow(/storage limit/);
  });
  it("reserves a fresh workspace using a consistent read",async()=>{
    send.mockResolvedValueOnce({Item:{pk:"WORKSPACE#w",sk:"PROFILE"}}).mockResolvedValueOnce({Attributes:{reservedImageBytes:2048,reservedImageCount:1}});
    await reserveUpload("w",2048);
    expect(send.mock.calls[0][0].input.ConsistentRead).toBe(true);
    expect(send.mock.calls[1][0].input.ConditionExpression).toContain("attribute_not_exists(imageBytes)");
  });
  it("rechecks capacity when another upload changes the reservation",async()=>{
    send.mockResolvedValueOnce({Item:{imageBytes:MAX-4096,reservedImageBytes:0}})
      .mockRejectedValueOnce(Object.assign(new Error("Changed"),{name:"ConditionalCheckFailedException"}))
      .mockResolvedValueOnce({Item:{imageBytes:MAX-4096,reservedImageBytes:3072}});
    await expect(reserveUpload("w",2048)).rejects.toThrow(/storage limit/);
    expect(send).toHaveBeenCalledTimes(3);
  });
  it("does not create an unconfigured workspace",async()=>{
    send.mockResolvedValueOnce({});
    await expect(reserveUpload("w",2048)).rejects.toThrow(/Workspace not found/);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
