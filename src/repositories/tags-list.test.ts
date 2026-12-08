import {expect,it,vi} from "vitest";
const {send}=vi.hoisted(()=>({send:vi.fn()}));
vi.mock("@/aws/dynamo/client",()=>({dynamo:()=>({send})}));
vi.mock("@/config/env",()=>({parseEnv:()=>({G2W_INVENTORY_TABLE:"inventory"})}));
import {listTags} from "./tags";
it("lists current tag memberships across pages instead of stale summary counts",async()=>{
 send.mockResolvedValueOnce({Items:[{sk:"LOOKUP#TAG#summer edit#a",itemId:"a",tags:["Summer Edit"]}],LastEvaluatedKey:{pk:"WORKSPACE#w",sk:"LOOKUP#TAG#summer edit#a"}})
 .mockResolvedValueOnce({Items:[{sk:"LOOKUP#TAG#summer edit#b",itemId:"b",tags:["Summer Edit"]},{sk:"LOOKUP#TAG#new tag#c",itemId:"c",tags:["New Tag"]},{sk:"LOOKUP#TAG#summer edit#old",itemId:"old",tags:["Summer Edit"],archived:true}]});
 expect(await listTags("w")).toEqual([{displayName:"New Tag",normalizedName:"new tag",itemCount:1},{displayName:"Summer Edit",normalizedName:"summer edit",itemCount:2}]);
 expect(send.mock.calls[0][0].input.ExpressionAttributeValues).toEqual({":pk":"WORKSPACE#w",":prefix":"LOOKUP#TAG#"});
});
