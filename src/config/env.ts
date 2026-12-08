import { z } from "zod";

const optionalName = z.string().min(3).max(255).optional();

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  AWS_REGION: z.literal("ap-south-1").default("ap-south-1"),
  G2W_IDENTITIES_TABLE: optionalName,
  G2W_WORKSPACES_TABLE: optionalName,
  G2W_INVENTORY_TABLE: optionalName,
  G2W_CATALOGUES_TABLE: optionalName,
  G2W_AUDIT_TABLE: optionalName,
  G2W_RATE_LIMITS_TABLE: optionalName,
  G2W_BUCKET: optionalName,
  G2W_BUDGET_FUNCTION: optionalName,
  G2W_EXPORT_QUEUE_URL: z.string().url().optional(),
  SESSION_SECRET: z.string().min(32).optional(),
  OWNER_RECOVERY_KEY: z.string().length(32).optional()
});

export type AppEnv = z.infer<typeof envSchema>;
export function parseEnv(input: NodeJS.ProcessEnv = process.env): AppEnv { return envSchema.parse(input); }
export function awsConfigured(env = parseEnv()): boolean {
  return Boolean(env.G2W_IDENTITIES_TABLE && env.G2W_WORKSPACES_TABLE && env.G2W_INVENTORY_TABLE && env.G2W_BUCKET);
}
