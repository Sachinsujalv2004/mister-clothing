import {describe,expect,it} from "vitest";
import {normalizeStockItems} from "./stock-view";

describe("normalizeStockItems",()=>{
  it("makes legacy stock records without tags safe for stock search",()=>{
    expect(normalizeStockItems([{itemId:"old-1",name:"Legacy fabric",sku:"LEG-1"}])).toEqual([{itemId:"old-1",name:"Legacy fabric",sku:"LEG-1",brand:"",category:"",fabric:"",price:0,quantity:0,moq:0,tags:[]}]);
  });
});
