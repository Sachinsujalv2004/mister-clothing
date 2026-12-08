import { describe, expect, it } from "vitest";
import { cardProjection } from "./inventory";

describe("inventory card projections",()=>{
  it("includes every field the stock grid needs",()=>expect(cardProjection({id:"i",sku:"SF-1",name:"Kurta",brand:"Mister",category:"Kurtas",fabric:"Linen",description:"Soft",moq:3,price:890,quantity:12,tags:["New"],version:2,updatedAt:"2026-11-06T00:00:00.000Z"})).toEqual({itemId:"i",sku:"SF-1",name:"Kurta",brand:"Mister",category:"Kurtas",fabric:"Linen",description:"Soft",moq:3,price:890,quantity:12,tags:["New"],version:2,updatedAt:"2026-11-06T00:00:00.000Z",archived:false}));
});
