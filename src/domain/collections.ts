import { z } from "zod";
import type { Role } from "./security";
export const collectionEntrySchema=z.object({type:z.enum(["item","tag"]),value:z.string().trim().min(1).max(160)});
export const collectionInputSchema=z.object({name:z.string().trim().min(1).max(100),description:z.string().trim().max(500).default(""),entries:z.array(collectionEntrySchema).max(90)});
export type CollectionInput=z.infer<typeof collectionInputSchema>;
export const canManageCollections=(role:Role)=>role==="owner"||role==="manager";
export function mergeCollectionItemIds(explicit:string[],fromTags:string[],limit=24,cursor=0){const all=[...new Set([...explicit,...fromTags])],items=all.slice(cursor,cursor+limit);return{items,nextCursor:cursor+limit<all.length?String(cursor+limit):undefined};}
