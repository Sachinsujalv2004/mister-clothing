import { describe, expect, it } from "vitest";
import { developmentPasswordMatches, hashPassword, verifyPassword, newSessionToken, sessionDigest, validateRecoveryKey, sessionIsValid } from "./auth";

describe("passwords", () => {
  it("accepts the correct password and rejects a different password", async () => {
    const hash = await hashPassword("a-strong-owner-password");
    expect(await verifyPassword(hash, "a-strong-owner-password")).toBe(true);
    expect(await verifyPassword(hash, "wrong-password")).toBe(false);
  });
  it("allows the local override only for the owner in development",()=>{
    const input={configuredPassword:"LocalTest#2026!",username:"milan",password:"LocalTest#2026!"};
    expect(developmentPasswordMatches({...input,nodeEnv:"development"})).toBe(true);
    expect(developmentPasswordMatches({...input,nodeEnv:"production"})).toBe(false);
    expect(developmentPasswordMatches({...input,nodeEnv:"test"})).toBe(false);
    expect(developmentPasswordMatches({...input,nodeEnv:"development",username:"manager"})).toBe(false);
  });
});

describe("sessions", () => {
  it("stores a digest rather than the opaque token", () => {
    const token = newSessionToken();
    expect(token).toHaveLength(43);
    expect(sessionDigest(token)).toMatch(/^[a-f0-9]{64}$/);
    expect(sessionDigest(token)).not.toContain(token);
  });

  it("rejects disabled, expired and revision-mismatched sessions", () => {
    const now = new Date("2026-11-06T10:00:00Z");
    expect(sessionIsValid({ disabled:false, expiresAt:"2026-11-06T11:00:00Z", sessionRevision:2, userRevision:2 }, now)).toBe(true);
    expect(sessionIsValid({ disabled:true, expiresAt:"2026-11-06T11:00:00Z", sessionRevision:2, userRevision:2 }, now)).toBe(false);
    expect(sessionIsValid({ disabled:false, expiresAt:"2026-11-06T09:00:00Z", sessionRevision:2, userRevision:2 }, now)).toBe(false);
    expect(sessionIsValid({ disabled:false, expiresAt:"2026-11-06T11:00:00Z", sessionRevision:1, userRevision:2 }, now)).toBe(false);
  });
});

describe("owner recovery", () => {
  it("compares the exact 32 character recovery key", () => {
    const key = "testRecoveryKey1234567890ABCDE__";
    expect(validateRecoveryKey(key, key)).toBe(true);
    expect(validateRecoveryKey(key, "testRecoveryKey1234567890ABCDE--")).toBe(false);
    expect(validateRecoveryKey(key, "short")).toBe(false);
  });
});
