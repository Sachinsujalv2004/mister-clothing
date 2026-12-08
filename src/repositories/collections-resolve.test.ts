import {beforeEach,expect,it,vi} from "vitest";
const {send,listStockByTag}=vi.hoisted(()=>({send:vi.fn(),listStockByTag:vi.fn()}));
vi.mock("@/aws/dynamo/client",()=>({dynamo:()=>({send})}));
vi.mock("@/config/env",()=>({parseEnv:()=>({G2W_CATALOGUES_TABLE:"catalogues"})}));
vi.mock("./inventory",()=>({listStockByTag}));
import {resolveCollectionItems} from "./collections";
beforeEach(()=>{vi.resetAllMocks();});
it("combines explicit styles and all tag matches without duplicates",async()=>{
 send.mockResolvedValueOnce({Item:{name:"Summer",revision:1}}).mockResolvedValueOnce({Items:[{type:"item",value:"explicit"},{type:"tag",value:"Summer"},{type:"tag",value:"Linen"}]});
 listStockByTag.mockResolvedValueOnce(Array.from({length:120},(_,i)=>({itemId:String(i)}))).mockResolvedValueOnce([{itemId:"explicit"},{itemId:"119"}]);
 const result=await resolveCollectionItems("w","collection");
 expect(result.name).toBe("Summer");expect(result.items).toHaveLength(121);expect(result.items[0]).toBe("explicit");expect(result.items[120]).toBe("119");
 expect(listStockByTag).toHaveBeenCalledWith("w","Summer");
});
it("does not resolve an archived collection",async()=>{
 send.mockResolvedValueOnce({Item:{name:"Archived",archived:true,revision:1}}).mockResolvedValueOnce({Items:[]});
 await expect(resolveCollectionItems("w","collection")).rejects.toThrow("Collection not found");
 expect(listStockByTag).not.toHaveBeenCalled();
});
