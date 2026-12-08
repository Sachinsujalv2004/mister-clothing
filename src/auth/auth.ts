import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { argon2id, argon2Verify } from "hash-wasm";

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 12 || password.length > 128) throw new Error("Password must contain 12 to 128 characters");
  return argon2id({
    password,
    salt: randomBytes(16),
    parallelism: 1,
    iterations: 3,
    memorySize: 65536,
    hashLength: 32,
    outputType: "encoded"
  });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try { return await argon2Verify({ password, hash }); } catch { return false; }
}

export function newSessionToken(): string { return randomBytes(32).toString("base64url"); }
export function sessionDigest(token: string): string { return createHash("sha256").update(token).digest("hex"); }

export function validateRecoveryKey(expected: string, supplied: string): boolean {
  if (expected.length !== 32 || supplied.length !== 32) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(supplied));
}

export function developmentPasswordMatches(input:{nodeEnv?:string;configuredPassword?:string;username:string;password:string}):boolean{
  return input.nodeEnv==="development"&&Boolean(input.configuredPassword)&&input.username==="milan"&&input.password===input.configuredPassword;
}

export function sessionIsValid(session: {
  disabled: boolean;
  expiresAt: string;
  sessionRevision: number;
  userRevision: number;
}, now = new Date()): boolean {
  return !session.disabled && session.sessionRevision === session.userRevision && new Date(session.expiresAt).getTime() > now.getTime();
}
