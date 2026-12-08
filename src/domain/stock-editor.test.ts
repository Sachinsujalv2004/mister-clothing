import {describe,expect,it} from "vitest";
import {parseVariantRows,formatVariantRows} from "./stock-editor";
describe("stock variant editor",()=>{
  it("round trips existing variant identities and prices",()=>{
    const variants=[{id:"existing",colour:"Sage",size:"M",quantity:21,price:890}];
    expect(parseVariantRows(formatVariantRows(variants),900,variants)).toEqual(variants);
  });
  it.each(["Sage | M | -1","Sage | M | 2.5","Sage | M"," | M | 3"])("rejects malformed quantities: %s",value=>expect(()=>parseVariantRows(value,890)).toThrow(/Row 1/));
});
