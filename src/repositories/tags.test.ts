import { describe, expect, it } from "vitest";
import { normalizeTags, tagSummaryDelta } from "./tags";

describe("tags",()=>{
  it("normalizes and deduplicates seller tags",()=>expect(normalizeTags([" Festive  Edit ","festive edit","READY"])).toEqual([{displayName:"Festive Edit",normalizedName:"festive edit"},{displayName:"READY",normalizedName:"ready"}]));
  it("calculates additions and removals for summary counts",()=>expect(tagSummaryDelta(["summer","ready"],["ready","festive"])).toEqual({added:["festive"],removed:["summer"]}));
});
