import {beforeEach,describe,expect,it,vi} from "vitest";
const {send,deletePrivateImages}=vi.hoisted(()=>({send:vi.fn(),deletePrivateImages:vi.fn()}));
vi.mock("@/aws/dynamo/client",()=>({dynamo:()=>({send})}));
vi.mock("@/aws/s3/uploads",()=>({deletePrivateImages}));
vi.mock("@/config/env",()=>({parseEnv:()=>({G2W_INVENTORY_TABLE:"inventory",G2W_WORKSPACES_TABLE:"workspaces"})}));
import {deleteStockImage,getStock,listStock,listStockByTag} from "./inventory";
beforeEach(()=>vi.resetAllMocks());
describe("complete stock reads",()=>{
 it("loads image records beyond the first database page",async()=>{
  const cursor={pk:"WORKSPACE#w#ITEM#i",sk:"IMAGE#1"};
  send.mockResolvedValueOnce({Items:[{entity:"item"}],LastEvaluatedKey:cursor}).mockResolvedValueOnce({Items:[{entity:"image",imageId:"last"}]});
  expect(await getStock("w","i")).toEqual([{entity:"item"},{entity:"image",imageId:"last"}]);
  expect(send.mock.calls[1][0].input.ExclusiveStartKey).toEqual(cursor);
 });
 it("loads the full stock library instead of stopping at 24 styles",async()=>{
  send.mockResolvedValueOnce({Items:Array.from({length:24},(_,i)=>({itemId:String(i)})),LastEvaluatedKey:{pk:"WORKSPACE#w",sk:"LOOKUP#UPDATED#24"}}).mockResolvedValueOnce({Items:[{itemId:"last"}]});
  const items=await listStock("w");expect(items).toHaveLength(25);expect(items[24].itemId).toBe("last");
 });
 it("loads every tag match and normalizes the tag lookup",async()=>{
  send.mockResolvedValueOnce({Items:[{itemId:"a"}],LastEvaluatedKey:{pk:"WORKSPACE#w",sk:"LOOKUP#TAG#summer edit#a"}}).mockResolvedValueOnce({Items:[{itemId:"b"},{itemId:"archived",archived:true}]});
  expect((await listStockByTag("w","  Summer   Edit  ")).map(item=>item.itemId)).toEqual(["a","b"]);
  expect(send.mock.calls[0][0].input.ExpressionAttributeValues).toEqual({":pk":"WORKSPACE#w",":prefix":"LOOKUP#TAG#summer edit#"});
 });
});

describe("stock photo cleanup", () => {
  const key = "workspaces/w/items/i/images/photo/v1/";
  const image = {pk:"WORKSPACE#w#ITEM#i", sk:"IMAGE#1", entity:"image", imageId:"photo", status:"ready", bytes:123,
    originalKey:`${key}original.jpg`, displayKey:`${key}display.jpg`, thumbnailKey:`${key}thumbnail.webp`};
  const profile = {entity:"item"};

  it("deletes every rendition before freeing storage in a conditional transaction", async () => {
    send.mockResolvedValueOnce({Items:[profile,image]}).mockResolvedValueOnce({});
    await expect(deleteStockImage("w","i","photo")).resolves.toBe(true);
    expect(deletePrivateImages).toHaveBeenCalledWith([image.originalKey,image.displayKey,image.thumbnailKey]);
    expect(deletePrivateImages.mock.invocationCallOrder[0]).toBeLessThan(send.mock.invocationCallOrder[1]);
    expect(send.mock.calls[1][0].input.TransactItems).toEqual([
      {Delete:expect.objectContaining({Key:{pk:image.pk,sk:image.sk},ConditionExpression:"imageId = :imageId"})},
      {Update:expect.objectContaining({TableName:"workspaces",ExpressionAttributeValues:{":bytes":123}})},
    ]);
  });

  it("keeps the record if S3 fails and skips repeat cleanup after the record is gone", async () => {
    send.mockResolvedValueOnce({Items:[profile,image]}).mockResolvedValueOnce({Items:[profile]});
    deletePrivateImages.mockRejectedValueOnce(new Error("S3 unavailable"));
    await expect(deleteStockImage("w","i","photo")).rejects.toThrow("S3 unavailable");
    expect(send).toHaveBeenCalledTimes(1);
    await expect(deleteStockImage("w","i","photo")).resolves.toBe(true);
    expect(deletePrivateImages).toHaveBeenCalledTimes(1);
  });
});
