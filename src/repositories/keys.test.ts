import { describe, expect, it } from "vitest";
import { itemPartition, cataloguePartition, workspacePartition, inventoryKeys, encodeCursor, decodeCursor } from "./keys";

describe("workspace-scoped keys", () => {
  it("embeds workspace in every seller-owned partition", () => {
    expect(workspacePartition("ws1")).toBe("WORKSPACE#ws1");
    expect(itemPartition("ws1", "item1")).toBe("WORKSPACE#ws1#ITEM#item1");
    expect(cataloguePartition("ws1", "cat1")).toBe("WORKSPACE#ws1#CATALOGUE#cat1");
  });

  it("creates normalized SKU, brand, category and tag lookups", () => {
    expect(inventoryKeys({ workspaceId:"ws1", itemId:"i1", sku:" SF 10 ", name:"Linen Kurta", brand:"MISTER", category:"Kurta", tags:["Summer", "New"] })).toEqual([
      { pk:"WORKSPACE#ws1", sk:"SKU#sf 10" },
      { pk:"WORKSPACE#ws1", sk:"LOOKUP#NAME#linen kurta#i1" },
      { pk:"WORKSPACE#ws1", sk:"LOOKUP#BRAND#mister#i1" },
      { pk:"WORKSPACE#ws1", sk:"LOOKUP#CATEGORY#kurta#i1" },
      { pk:"WORKSPACE#ws1", sk:"LOOKUP#TAG#new#i1" },
      { pk:"WORKSPACE#ws1", sk:"LOOKUP#TAG#summer#i1" }
    ]);
  });
});

describe("opaque cursors", () => {
  it("round trips a bounded DynamoDB continuation key", () => {
    const cursor = encodeCursor({ pk:"WORKSPACE#ws1", sk:"ITEM#i1" });
    expect(decodeCursor(cursor)).toEqual({ pk:"WORKSPACE#ws1", sk:"ITEM#i1" });
  });

  it("rejects malformed cursors", () => expect(() => decodeCursor("not-json")).toThrow("Invalid cursor"));
  it("rejects a cursor copied from another workspace",()=>expect(()=>decodeCursor(encodeCursor({pk:"WORKSPACE#other",sk:"LOOKUP#UPDATED#x"}),"wanted")).toThrow("Invalid cursor"));
});
