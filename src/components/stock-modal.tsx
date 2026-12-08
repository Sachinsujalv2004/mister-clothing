"use client";
import { useEffect, useRef, useState } from "react";
import type { Role } from "@/domain/security";
import { logPhotoError } from "@/domain/photo-diagnostics";
import { stockInputSchema } from "@/domain/stock";
import { formatVariantRows, parseVariantRows, type EditableVariant } from "@/domain/stock-editor";
import { ImageCarousel, type CarouselImage } from "./image-carousel";
import { Modal } from "./modal";
import { PhotoManager, uploadStockPhoto, validatePhotoFiles } from "./photo-manager";
import {TagInput} from "./tag-input";
export type StockModalItem = {
  id: string; version: number; name: string; sku: string; brand: string;
  category: string; fabric: string; description: string; moq: number; price: number;
  quantity: number; tags: string[]; variants: EditableVariant[];
  colour?: string; sizes?: string; images?: CarouselImage[];
  archived?: boolean;
};
const empty = { name: "", sku: "", brand: "Mister Clothing", category: "Kurtas", fabric: "", colour: "", sizes: "", description: "", moq: 1, price: 0, quantity: 0, tags: [] as string[], variantRows: "" };
function fields(item: StockModalItem) {
  return { name: item.name, sku: item.sku, brand: item.brand || "Mister Clothing", category: item.category, fabric: item.fabric || "", colour: item.colour || [...new Set((item.variants || []).map(v => v.colour))].join(", "), sizes: item.sizes || [...new Set((item.variants || []).map(v => v.size))].join(", "), description: item.description || "", moq: item.moq, price: item.price, quantity: item.quantity, tags: item.tags || [], variantRows: formatVariantRows(item.variants) };
}
export function StockModal({ open, mode, role, initialItem, itemId, onClose, onSaved }: {
  open: boolean; mode: "add" | "view" | "edit"; role: Role; initialItem?: StockModalItem;
  itemId?: string; onClose: () => void; onSaved: (item: StockModalItem) => void;
}) {
  const readOnly = role === "salesperson" || mode === "view";
  const [form, setForm] = useState(empty), [current, setCurrent] = useState(initialItem);
  const [message, setMessage] = useState(""), [busy, setBusy] = useState(false), [loading, setLoading] = useState(false), [dirty, setDirty] = useState(false);
  const [pendingPhotos, setPendingPhotos] = useState<File[]>([]);
  const photoHeading = useRef<HTMLHeadingElement>(null);
  const deletedPhotoIds = useRef(new Set<string>());
  const [availableCategories,setAvailableCategories]=useState<string[]>([]),[creatingCategory,setCreatingCategory]=useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true;
    deletedPhotoIds.current.clear();
    setCurrent(initialItem); setForm(initialItem ? fields(initialItem) : empty);
    setMessage(""); setDirty(false); setPendingPhotos([]); setLoading(false);setCreatingCategory(false);
    fetch("/api/stock/categories",{cache:"no-store"}).then(response=>response.ok?response.json():Promise.reject()).then(body=>{if(active)setAvailableCategories(Array.isArray(body.categories)?body.categories:[]);}).catch(()=>{if(active)setAvailableCategories([]);});
    if (itemId && !initialItem) {
      setLoading(true);
      fetch(`/api/stock/${itemId}`).then(async response => {
        if (!response.ok) throw new Error("Could not load stock. Close and try again.");
        return response.json();
      }).then(({ item }) => { if (active) { setCurrent(item); setForm(fields(item)); } })
        .catch(error => { if (active) setMessage(error.message); })
        .finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; };
  }, [open, itemId, initialItem]);
  function field(name: keyof typeof form, value: string | number | string[]) { setForm(previous => ({ ...previous, [name]: value })); setDirty(true); }
  async function refreshPhotos() {
    if (!current) return;
    const knownIds = new Set(current.images?.map(photo => photo.id));
    let response: Response | undefined;
    let attempts = 0;
    try {
      while (attempts < 12) {
        attempts++;
        await new Promise(resolve => setTimeout(resolve, 1250));
        response = undefined;
        response = await fetch(`/api/stock/${current.id}`);
        if (!response.ok) continue;
        const { item }: { item: StockModalItem } = await response.json();
        const updated = { ...item, images: item.images?.filter(photo => !deletedPhotoIds.current.has(photo.id)) };
        setCurrent(updated);
        if (updated.images?.some(photo => !knownIds.has(photo.id))) { onSaved(updated); return; }
      }
      throw new Error("New photos did not appear before the refresh timed out");
    } catch (error) {
      logPhotoError("refresh-photos", { method: "GET", endpoint: "/api/stock/:itemId", itemId: current.id, attempts }, error, response);
      setMessage("Photos uploaded and are still processing. Reopen this item shortly to see them.");
    }
  }
  async function reorderPhotos(next:CarouselImage[]){
    if(!current?.images)return;setBusy(true);setMessage("");
    let response: Response | undefined;
    try{response=await fetch(`/api/stock/${current.id}/images`,{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({imageIds:next.map(image=>image.id)})});const body=await response.json().catch(()=>({}));if(!response.ok)throw new Error(body.error||"Could not reorder photos");const updated={...current,images:next};setCurrent(updated);onSaved(updated);setMessage("Photo order saved.");}
    catch(error){
      logPhotoError("reorder-photos", { method: "PATCH", endpoint: "/api/stock/:itemId/images", itemId: current.id, photoCount: next.length }, error, response);
      setMessage(error instanceof Error?error.message:"Could not reorder photos");
    }finally{setBusy(false);}
  }
  async function deletePhoto(image: CarouselImage) {
    if (!current?.images || readOnly || !window.confirm("Delete this product photo?")) return;

    setBusy(true);
    setMessage("");
    let response: Response | undefined;
    let diagnosticCode: string | undefined;
    try {
      response = await fetch(
        `/api/stock/${encodeURIComponent(current.id)}/images/${encodeURIComponent(image.id)}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        if (typeof body?.diagnosticCode === "string") diagnosticCode = body.diagnosticCode;
        throw new Error(body?.error || "Could not delete this photo. Please retry.");
      }
      deletedPhotoIds.current.add(image.id);
      const updated = { ...current, images: current.images.filter(photo => photo.id !== image.id) };
      photoHeading.current?.focus();
      setCurrent(previous => previous?.id === current.id
        ? { ...previous, images: previous.images?.filter(photo => photo.id !== image.id) }
        : previous);
      onSaved(updated);
      setMessage("Photo deleted.");
    } catch (error) {
      logPhotoError("delete-photo", {
        method: "DELETE", endpoint: "/api/stock/:itemId/images/:imageId", itemId: current.id, imageId: image.id, diagnosticCode,
      }, error, response);
      setMessage(error instanceof Error ? error.message : "Could not delete this photo. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault(); setMessage(""); setBusy(true);
    try {
      const variants = parseVariantRows(form.variantRows, Number(form.price), current?.variants);
      const parsed = stockInputSchema.safeParse({ ...form, styleQuantity: Number(form.quantity), variants });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message || "Check the stock details.");
      const response = await fetch(current ? `/api/stock/${current.id}` : "/api/stock", {
        method: current ? "PATCH" : "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...parsed.data, ...(current ? { expectedVersion: current.version } : {}) }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Stock could not be saved");
      const item = { ...current, ...parsed.data, ...body.item, variants, quantity: body.item.quantity ?? (variants.length ? variants.reduce((sum, v) => sum + v.quantity, 0) : Number(form.quantity)), images: current?.images || [] };
      setCurrent(item); setDirty(false); onSaved(item);
      const remaining: File[] = [];
      for (const photo of pendingPhotos) { try { await uploadStockPhoto(item.id, photo); } catch { remaining.push(photo); } }
      setPendingPhotos(remaining);
      if (remaining.length) { setMessage("Stock saved, but some photos could not upload. Choose those files again to retry."); return; }
      if (mode === "add") setMessage(pendingPhotos.length ? "Stock saved. Your photos are processing." : "Stock saved. Add photos above, or close to return to your library.");
      else onClose();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Stock could not be saved"); }
    finally { setBusy(false); }
  }
  const disabled = readOnly || busy || loading || Boolean(itemId && !current);
  async function remove(){
    if(!current||readOnly||!confirm(`Delete “${current.name}” from active stock?`))return;
    setBusy(true);setMessage("");
    try{const response=await fetch(`/api/stock/${current.id}`,{method:"DELETE",headers:{"content-type":"application/json"},body:JSON.stringify({expectedVersion:current.version})});const body=await response.json().catch(()=>({}));if(!response.ok)throw new Error(body.error||"Could not delete stock");onSaved({...current,archived:true});onClose();}catch(error){setMessage(error instanceof Error?error.message:"Could not delete stock");}finally{setBusy(false);}
  }
  const input = (label: string, name: Exclude<keyof typeof form,"tags">, type = "text") => <label>{label}<input aria-label={label} type={type} value={form[name]} disabled={disabled} min={type === "number" ? name === "moq" ? 1 : 0 : undefined} step={type === "number" ? name === "price" ? "0.01" : "1" : undefined} onChange={event => field(name, type === "number" ? Number(event.target.value) : event.target.value)} required={["name", "sku", "brand", "category"].includes(name)} /></label>;
  const categories = [...new Set(["Kurtas","Co-ord sets","Shirts","Dresses","Other",...availableCategories,form.category].filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  const total = form.variantRows.trim() ? form.variantRows.split(/\r?\n/).reduce((sum, row) => sum + (Number(row.split("|")[2]) || 0), 0) : null;
  return <Modal open={open} title={mode === "add" && !current ? "Add your stock details" : readOnly ? "Your stock details" : "Refine your stock details"} eyebrow="STOCK DETAILS" onClose={onClose} dirty={dirty} className="stock-details-modal" footer={<>{current&&!readOnly?<button type="button" className="danger-action stock-delete" disabled={busy||loading} onClick={remove}>Delete stock</button>:null}<button type="button" className="stock-cancel" onClick={() => { if (!dirty || window.confirm("Discard your unsaved changes?")) onClose(); }}>{readOnly ? "Close" : "Cancel"}</button>{!readOnly ? <button className="button primary" form="stock-details-form" type="submit" disabled={disabled}>{busy ? "Saving…" : "Save item"}</button> : null}</>}>
    <form id="stock-details-form" className="stock-modal-form" onSubmit={save} aria-busy={busy || loading}>
      <section className="stock-product-photos"><h3 ref={photoHeading} tabIndex={-1}>Product photos</h3>{current?.images?.length ? <ImageCarousel images={current.images} onReorder={!readOnly&&current.images.length>1?reorderPhotos:undefined} onDelete={!readOnly ? deletePhoto : undefined} busy={busy}/> : <div className="stock-photo-placeholder">No photos uploaded yet. Add pictures below.</div>}
        {!readOnly && current ? <PhotoManager key={current.id} itemId={current.id} existingCount={current.images?.length || 0} onUploaded={refreshPhotos} /> : !readOnly ? <label className="stock-pending-upload">Upload photos<input type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label="Upload photos" disabled={busy || loading} onChange={event => { const checked = validatePhotoFiles(Array.from(event.target.files || []), 0); setPendingPhotos(checked.accepted); setMessage(checked.errors.join(" ")); setDirty(true); }} /><small>JPEG, PNG or WebP · 8 MB each, with no photo count limit. Photos upload when you save the item.</small>{pendingPhotos.length ? <small>{pendingPhotos.length} photos ready to upload</small> : null}</label> : null}
      </section>
      {loading ? <p role="status">Loading stock details…</p> : null}
      <div className="form-grid">
        <div className="full stock-brand-field">{input("Brand", "brand")}</div>
        {input("Item name", "name")}{input("SKU / style code", "sku")}
        <label>Category<select aria-label="Category" value={creatingCategory?"__new__":form.category} disabled={disabled} required onChange={event=>{if(event.target.value==="__new__"){setCreatingCategory(true);field("category","");}else{setCreatingCategory(false);field("category",event.target.value);}}}>{categories.map(category=><option key={category} value={category}>{category}</option>)}{!readOnly?<option value="__new__">+ Create new category…</option>:null}</select>{creatingCategory?<input aria-label="New category name" value={form.category} disabled={disabled} maxLength={100} required autoFocus placeholder="Type the new category" onChange={event=>field("category",event.target.value)}/>:null}<small>{readOnly?"":"Choose an available category or create and assign a new one."}</small></label>
        {input("Fabric", "fabric")}{input("Colour", "colour")}{input("Sizes", "sizes")}
        {input("Selling price (₹)", "price", "number")}
        {total === null ? input("Available pieces", "quantity", "number") : <label>Available pieces<input aria-label="Available pieces" type="number" value={total} readOnly disabled={disabled}/><small>Calculated from colour / size quantities</small></label>}
        {input("Minimum order quantity", "moq", "number")}<TagInput value={form.tags} onChange={tags=>field("tags",tags)} disabled={disabled}/>
        <label className="full">Colour / size quantities<textarea aria-label="Colour / size quantities" value={form.variantRows} disabled={disabled} onChange={event => field("variantRows", event.target.value)} placeholder={"Sage | S | 21\nSage | M | 21"} rows={4}/><small>One row per colour and size: Colour | Size | Quantity. When entered, the style total is calculated from these rows.</small></label>
        <label className="full">Description<textarea aria-label="Description" value={form.description} disabled={disabled} onChange={event => field("description", event.target.value)} rows={3}/></label>
      </div>
      {message ? <p className="form-message" role="status">{message}</p> : null}
    </form>
  </Modal>;
}
