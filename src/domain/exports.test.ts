import { describe,expect,it } from "vitest";import { exportInputSchema,formatShareMessage } from "./exports";
describe("exports",()=>{
 it("formats only customer-safe fields in rupees without tax wording",()=>{const text=formatShareMessage([{name:"Linen Kurta",sku:"SF-1",description:"Soft linen",fabric:"Linen",moq:3,price:890,quantity:12}],{includeSeller:true,includePrice:true,includeStock:false,sellerName:"Mister Clothing"});expect(text).toContain("₹890 / piece");expect(text).not.toMatch(/cost|internal|gst|tax|12 pcs/i);});
 it("caps a share at 90 stock entries and 100 images",()=>{expect(exportInputSchema.safeParse({itemIds:Array.from({length:91},(_,i)=>String(i)),imageIds:[],includeSeller:true,includePrice:true,includeStock:false,message:""}).success).toBe(false);expect(exportInputSchema.safeParse({itemIds:["a"],imageIds:Array.from({length:101},(_,i)=>String(i)),includeSeller:true,includePrice:true,includeStock:false,message:""}).success).toBe(false);});
});
