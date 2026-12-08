import { v7 as uuidv7 } from "uuid";

export type Role = string;
export type CostState = "normal" | "uploads-paused" | "processing-paused";

export const fixedIdentity = Object.freeze({
  workspace: "Mister Clothing",
  product: "G2W",
  owner: "Milan Singal",
  username: "milan"
});

export function newId(): string { return uuidv7(); }

export function canMutateStock(role: Role): boolean {
  return role === "owner" || role === "manager";
}

export function canManageUser(actor: Role, target: Role, targetId: string, actorId = "actor"): boolean {
  if (!targetId || !actorId || target === "owner") return false;
  return actor !== "salesperson";
}

export function costState(spend: number, budget: number): CostState {
  if (!Number.isFinite(budget) || budget < 5) throw new Error("Budget must be at least USD 5");
  const ratio = spend / budget;
  if (ratio >= 1) return "processing-paused";
  if (ratio >= 0.9) return "uploads-paused";
  return "normal";
}
