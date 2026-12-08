import { z } from "zod";

export const variantSchema = z.object({ id:z.string().uuid(), colour:z.string().trim().min(1).max(80), size:z.string().trim().min(1).max(40), quantity:z.number().int().min(0).max(1_000_000), price:z.number().nonnegative().max(100_000_000) });
export const stockInputSchema = z.object({
  sku:z.string().trim().min(1).max(80), name:z.string().trim().min(1).max(160), brand:z.string().trim().min(1).max(120), category:z.string().trim().min(1).max(100),
  description:z.string().trim().max(4000).default(""), fabric:z.string().trim().max(240).default(""), moq:z.number().int().min(1).max(1_000_000),
  colour:z.string().trim().max(240).default(""), sizes:z.string().trim().max(240).default(""),
  price:z.number().nonnegative().max(100_000_000), styleQuantity:z.number().int().min(0).max(1_000_000), tags:z.array(z.string().trim().min(1).max(60)).max(20).default([]), variants:z.array(variantSchema).max(50).default([])
}).superRefine((value, ctx) => {
  const seen = new Set<string>();
  for (const variant of value.variants) { const key=`${variant.colour.toLowerCase()}|${variant.size.toLowerCase()}`; if(seen.has(key)) ctx.addIssue({code:"custom",message:"Duplicate colour and size variant",path:["variants"]}); seen.add(key); }
});
export type StockInput = z.infer<typeof stockInputSchema>;
