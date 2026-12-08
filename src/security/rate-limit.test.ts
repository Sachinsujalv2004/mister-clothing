import { describe, expect, it } from "vitest";
import { rateLimitPolicy, rateLimitRecord } from "./rate-limit";

describe("rate limiting",()=>{
  it("uses isolated hashed subjects and a 15 minute login window",()=>{
    expect(rateLimitPolicy("login-ip")).toEqual({limit:10,windowSeconds:900});
    const record=rateLimitRecord({kind:"login-ip",subject:"203.0.113.9",nowMs:1_700_000_000_000});
    expect(record.pk).toMatch(/^LIMIT#login-ip#[a-f0-9]{64}$/);
    expect(record.sk).toBe("WINDOW#1699999200");
    expect(record.ttl).toBe(1700001000);
    expect(record.pk).not.toContain("203.0.113.9");
  });
  it("pins recovery and bootstrap to five attempts per hour",()=>{
    expect(rateLimitPolicy("bootstrap-ip")).toEqual({limit:5,windowSeconds:3600});
    expect(rateLimitPolicy("recovery-ip")).toEqual({limit:5,windowSeconds:3600});
  });
});
