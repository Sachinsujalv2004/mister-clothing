import type { StockInput } from "./stock";
export type EditableVariant = StockInput["variants"][number];
export function parseVariantRows(value: string, price: number, previous: EditableVariant[] = []): EditableVariant[] {
  return value.split(/\r?\n/).filter(row => row.trim()).map((row, index) => {
    const parts = row.split("|").map(part => part.trim());
    if (parts.length !== 3 || !parts[0] || !parts[1] || !/^\d+$/.test(parts[2])) throw new Error(`Row ${index + 1}: use Colour | Size | Quantity, with a whole number quantity.`);
    const existing = previous.find(v => v.colour.toLowerCase() === parts[0].toLowerCase() && v.size.toLowerCase() === parts[1].toLowerCase());
    return { id: existing?.id || crypto.randomUUID(), colour: parts[0], size: parts[1], quantity: Number(parts[2]), price: existing?.price ?? price };
  });
}
export function formatVariantRows(variants: EditableVariant[] = []) { return variants.map(v => `${v.colour} | ${v.size} | ${v.quantity}`).join("\n"); }
