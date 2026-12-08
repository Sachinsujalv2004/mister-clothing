import { describe,expect,it } from "vitest";import { canManageCatalogues,catalogueInputSchema } from "./catalogues";
describe("catalogues",()=>{
 it("supports more than eight selected images per stock entry",()=>expect(catalogueInputSchema.safeParse({title:"Photos",entries:[{itemId:"a",imageIds:Array.from({length:20},(_,i)=>`photo-${i}`)}]}).success).toBe(true));
 it("rejects duplicate stock and more than 90 entries",()=>{expect(catalogueInputSchema.safeParse({title:"Festive",introduction:"",entries:[{itemId:"a",imageIds:[]},{itemId:"a",imageIds:[]}]}).success).toBe(false);expect(catalogueInputSchema.safeParse({title:"Festive",introduction:"",entries:Array.from({length:91},(_,i)=>({itemId:String(i),imageIds:[]}))}).success).toBe(false);});
 it("allows only owner and manager mutations",()=>{expect(canManageCatalogues("owner")).toBe(true);expect(canManageCatalogues("manager")).toBe(true);expect(canManageCatalogues("salesperson")).toBe(false);});
});
