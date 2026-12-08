import { z } from "zod";

const normalize = (value: string) => value.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("en-IN");
export const workspacePartition = (workspaceId: string) => `WORKSPACE#${workspaceId}`;
export const itemPartition = (workspaceId: string, itemId: string) => `${workspacePartition(workspaceId)}#ITEM#${itemId}`;
export const cataloguePartition = (workspaceId: string, catalogueId: string) => `${workspacePartition(workspaceId)}#CATALOGUE#${catalogueId}`;

export function inventoryKeys(input: { workspaceId:string; itemId:string; sku:string; name:string; brand:string; category:string; tags:string[] }) {
  const base = workspacePartition(input.workspaceId);
  return [
    { pk:base, sk:`SKU#${normalize(input.sku)}` },
    { pk:base, sk:`LOOKUP#NAME#${normalize(input.name)}#${input.itemId}` },
    { pk:base, sk:`LOOKUP#BRAND#${normalize(input.brand)}#${input.itemId}` },
    { pk:base, sk:`LOOKUP#CATEGORY#${normalize(input.category)}#${input.itemId}` },
    ...[...new Set(input.tags.map(normalize))].sort().map(tag => ({ pk:base, sk:`LOOKUP#TAG#${tag}#${input.itemId}` }))
  ];
}

const cursorSchema = z.object({ pk:z.string().min(1), sk:z.string().min(1) }).strict();
export function encodeCursor(value: {pk:string;sk:string}) { return Buffer.from(JSON.stringify(value)).toString("base64url"); }
export function decodeCursor(value: string,workspaceId?:string) {
  try { const cursor=cursorSchema.parse(JSON.parse(Buffer.from(value, "base64url").toString("utf8")));if(workspaceId&&cursor.pk!==workspacePartition(workspaceId))throw new Error("Invalid cursor");return cursor; }
  catch { throw new Error("Invalid cursor"); }
}
