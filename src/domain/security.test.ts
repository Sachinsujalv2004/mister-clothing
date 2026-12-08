import { describe, expect, it } from "vitest";
import { canManageUser, canMutateStock, costState, fixedIdentity, newId } from "./security";

describe("role policy", () => {
  it("prevents a manager from targeting the owner", () => {
    expect(canManageUser("manager", "owner", "other-user")).toBe(false);
  });

  it("allows managers to manage non-owner accounts including their own", () => {
    expect(canManageUser("manager", "manager", "other-user", "current-user")).toBe(true);
    expect(canManageUser("manager", "salesperson", "other-user", "current-user")).toBe(true);
    expect(canManageUser("manager", "manager", "current-user", "current-user")).toBe(true);
  });

  it("allows only owner and manager to mutate stock", () => {
    expect(canMutateStock("owner")).toBe(true);
    expect(canMutateStock("manager")).toBe(true);
    expect(canMutateStock("salesperson")).toBe(false);
  });
});

describe("fixed identity", () => {
  it("uses the approved Mister Clothing identity", () => {
    expect(fixedIdentity).toEqual({ workspace: "Mister Clothing", product: "G2W", owner: "Milan Singal", username: "milan" });
  });
});

describe("budget protection", () => {
  it("pauses uploads at 90 percent and background work at 100 percent", () => {
    expect(costState(17.99, 20)).toBe("normal");
    expect(costState(18, 20)).toBe("uploads-paused");
    expect(costState(20, 20)).toBe("processing-paused");
  });
});

describe("identifiers", () => {
  it("creates UUID identifiers", () => expect(newId()).toMatch(/^[0-9a-f-]{36}$/));
});
