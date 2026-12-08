import { describe, expect, it } from "vitest";
import { redactHealthError, latencyBand, validateBudget } from "./health";

describe("health disclosure controls", () => {
  it("returns safe messages without AWS resource details", () => {
    expect(redactHealthError(new Error("AccessDenied arn:aws:s3:::secret-bucket account 123456789"))).toBe("Check production AWS permissions or resource configuration.");
  });
  it("reports coarse latency bands", () => { expect(latencyBand(99)).toBe("under 100 ms"); expect(latencyBand(100)).toBe("100–500 ms"); expect(latencyBand(501)).toBe("over 500 ms"); });
});

describe("owner budget", () => {
  it("accepts whole dollars from 5 to 500", () => { expect(validateBudget(20)).toBe(20); expect(()=>validateBudget(4)).toThrow(); expect(()=>validateBudget(500.5)).toThrow(); });
});
