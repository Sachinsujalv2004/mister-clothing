import { describe,expect,it } from "vitest";
import { canManageCollections, collectionInputSchema, mergeCollectionItemIds } from "./collections";

describe("collections",()=>{
  it("deduplicates explicit and tag-derived item ids",()=>expect(mergeCollectionItemIds(["a","b"],["b","c"],2)).toEqual({items:["a","b"],nextCursor:"2"}));
  it("caps collections at 90 entries",()=>expect(collectionInputSchema.safeParse({name:"Edit",description:"",entries:Array.from({length:91},(_,i)=>({type:"item",value:`item-${i}`}))}).success).toBe(false));
  it("keeps sales users read-only",()=>{expect(canManageCollections("owner")).toBe(true);expect(canManageCollections("manager")).toBe(true);expect(canManageCollections("salesperson")).toBe(false);});
});
