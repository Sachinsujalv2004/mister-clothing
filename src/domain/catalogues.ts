import { z } from "zod";import type { Role } from "./security";
const entry=z.object({itemId:z.string().min(1).max(100),imageIds:z.array(z.string().min(1).max(100)).default([])});
export const catalogueInputSchema=z.object({title:z.string().trim().min(1).max(100),introduction:z.string().trim().max(1000).default(""),entries:z.array(entry).min(1).max(90)}).superRefine((value,ctx)=>{const ids=value.entries.map(x=>x.itemId);if(new Set(ids).size!==ids.length)ctx.addIssue({code:"custom",message:"Duplicate stock item",path:["entries"]});});
export type CatalogueInput=z.infer<typeof catalogueInputSchema>;export const canManageCatalogues=(role:Role)=>role==="owner"||role==="manager";
