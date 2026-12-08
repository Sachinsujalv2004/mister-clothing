"use client";
/* eslint-disable @next/next/no-img-element */
import { useMemo, useReducer, useState } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@/domain/security";
import type { StockView } from "@/domain/stock-view";
import { filterStock, selectionReducer } from "@/domain/stock-library";
import { ImageIcon, Plus, Search, ArrowUpRight } from "./icons";
import { StockModal } from "./stock-modal";
import { CatalogueModal } from "./catalogue-modal";
import { ShareModal } from "./share-modal";
type Props = {
  items: StockView[];
  catalogueCount: number;
  role: Role;
  initialSelectedIds?: string[];
  onOpen?: (id: string) => void;
  onAdd?: () => void;
  onSaveCatalogue?: (ids: string[]) => void;
  onPrepareShare?: (ids: string[]) => void;
};
export function StockLibraryClient({
  items,
  catalogueCount,
  role,
  initialSelectedIds = [],
  onOpen,
  onAdd,
  onSaveCatalogue,
  onPrepareShare,
}: Props) {
  const router = useRouter(),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState("All"),
    [tag, setTag] = useState(""),
    [selected, dispatch] = useReducer(selectionReducer, initialSelectedIds),
    [modal, setModal] = useState<{
      mode: "add" | "view" | "edit";
      itemId?: string;
    } | null>(null),
    [catalogueOpen, setCatalogueOpen] = useState(false),
    [shareOpen, setShareOpen] = useState(false);
  const categories = [
      "All",
      ...new Set(items.map((x) => x.category).filter(Boolean)),
    ],
    tags = [...new Set(items.flatMap((x) => x.tags))],
    shown = useMemo(
      () => filterStock(items, query, category, tag),
      [items, query, category, tag],
    );
  const open = (id: string) =>
      onOpen
        ? onOpen(id)
        : setModal({
            mode: role === "salesperson" ? "view" : "edit",
            itemId: id,
          }),
    add = () => (onAdd ? onAdd() : setModal({ mode: "add" }));
  const shareItems = useMemo(() => items.filter(item => selected.includes(item.itemId)), [items, selected]);
  return (
    <>
      <div className="stock-studio">
      <header className="page-heading">
        <div>
          <span className="eyebrow">THE SHARING STUDIO</span>
          <h1>Good stock deserves to be seen.</h1>
          <p>Keep the details here. Take the conversation to WhatsApp.</p>
        </div>
        {role !== "salesperson" ? (
          <button className="button primary" onClick={add}>
            <Plus size={16} /> Add stock
          </button>
        ) : null}
      </header>
      <section className="stats">
        <div>
          <span>STOCK STYLES</span>
          <strong>{items.length}</strong>
          <small>Your ready-to-share library</small>
        </div>
        <div>
          <span>AVAILABLE PIECES</span>
          <strong>{items.reduce((sum, x) => sum + x.quantity, 0)}</strong>
          <small>Across all styles</small>
        </div>
        <div>
          <span>SAVED CATALOGUES</span>
          <strong>{catalogueCount}</strong>
          <small>Curated for a conversation</small>
        </div>
        <div className="stat-accent">
          <span>FROM STOCK TO WHATSAPP</span>
          <p>Select. Curate. Share.</p>
          <small>One style or a whole collection.</small>
        </div>
      </section>
      <div className="library-bar">
        <div>
          <h2>
            Your stock library <small>{shown.length} {shown.length === 1 ? "style" : "styles"}</small>
          </h2>
          <p>A considered collection, always within reach.</p>
        </div>
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Search stock"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, SKU, fabric or tag"
          />
        </label>
      </div>
      <div className="filters">
        <div>
          {categories.map((value) => (
            <button
              key={value}
              className={category === value ? "active" : ""}
              aria-pressed={category === value}
              onClick={() => setCategory(value)}
            >
              {value === "All" ? "All stock" : value}
            </button>
          ))}
        </div>
        <label>
          Tag
          <select value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">All tags</option>
            {tags.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
        <label className="select-all">
          <input
            type="checkbox"
            aria-label="Select visible"
            checked={
              shown.length > 0 &&
              shown.every((x) => selected.includes(x.itemId))
            }
            onChange={() => dispatch({type: shown.every(x => selected.includes(x.itemId)) ? "deselect-visible" : "select-visible", ids: shown.map(x => x.itemId)})}
          />{" "}
          Select visible
        </label>
      </div>
      <section className="stock-grid">
        {shown.map((item) => (
          <article
            className={`stock-card ${selected.includes(item.itemId) ? "selected" : ""}`}
            key={item.itemId}
          >
            <div className="photo">
              <button className="stock-photo-open" type="button" aria-label={`View photos of ${item.name}`} onClick={() => open(item.itemId)}>
              {item.coverUrl ? (
                <img src={item.coverUrl} alt={`${item.name} product`} />
              ) : (
                <span className="stock-photo-empty"><ImageIcon size={28} strokeWidth={1.2} /><span>Add product photo</span></span>
              )}
              </button>
              <label>
                <input
                  type="checkbox"
                  aria-label={`Select ${item.name}`}
                  checked={selected.includes(item.itemId)}
                  onChange={() => dispatch({ type: "toggle", id: item.itemId })}
                />
              </label>
              <span
                className={`stock-status ${item.quantity <= Math.max(item.moq * 4, 12) ? "low" : ""}`}
              >
                {item.quantity === 0 ? "Out of stock" : item.quantity <= Math.max(item.moq * 4, 12) ? "Limited stock" : "Ready stock"}
              </span>
            </div>
            <div className="card-body">
              <div className="card-kicker">
                <span>{item.sku}</span>
                <span>{item.category}</span>
              </div>
              <h3>{item.name}</h3>
              <p className="card-description">
                {[item.fabric, item.sizes].filter(Boolean).join(" · ") || "Fabric details not added"}
              </p>
              <div className="tags">
                {item.tags.map((value) => (
                  <span className="tag" key={value}>
                    {value}
                  </span>
                ))}
              </div>
              <details className="card-variants">
                <summary>Colour &amp; size quantities</summary>
                {item.variants?.length ? <ul>{item.variants.map((variant, index) => <li key={index}><span>{variant.colour} · {variant.size}</span><strong>{variant.quantity} pcs</strong></li>)}</ul> : <p>No colour / size breakdown added.</p>}
              </details>
              <div className="card-bottom">
                <div>
                  <strong>₹{item.price.toLocaleString("en-IN")}</strong>
                  <small>
                    {item.quantity} pcs available · MOQ {item.moq}
                  </small>
                </div>
                <button
                  aria-label={`Open ${item.name}`}
                  onClick={() => open(item.itemId)}
                >
                  {role === "salesperson" ? "View" : "View / edit"} ↗
                </button>
              </div>
            </div>
          </article>
        ))}
      </section>
      {!shown.length ? <section className="stock-empty"><h3>{items.length ? "No matching stock" : "Your stock library starts here"}</h3><p>{items.length ? "Try another search, category or tag." : "Add your first style to keep photos, quantities and customer selections together."}</p>{!items.length && role !== "salesperson" ? <button className="button primary" onClick={add}><Plus size={16}/> Add stock</button> : null}</section> : null}
      </div>
      {selected.length ? (
        <aside className="selection-bar stock-selection-ribbon" aria-label="Selected stock actions">
          <div>
            <strong aria-live="polite">{selected.length} {selected.length === 1 ? "style" : "styles"} selected</strong>
            <small>A single style, a group, or a whole catalogue.</small>
          </div>
          <div className="selection-ribbon-actions">
          <button onClick={() => dispatch({ type: "clear" })}>Clear</button>
          {role !== "salesperson" ? (
            <button onClick={() => onSaveCatalogue ? onSaveCatalogue(selected) : setCatalogueOpen(true)}>
              Save catalogue
            </button>
          ) : null}
          <button
            className="button primary"
            onClick={() => onPrepareShare ? onPrepareShare(selected) : setShareOpen(true)}
          >
            <img src="/icons/whatsapp.svg" width={20} height={20} alt="" aria-hidden="true" /> Prepare to share <ArrowUpRight size={12} aria-hidden="true" />
          </button>
          </div>
        </aside>
      ) : null}
      {modal ? (
        <StockModal
          open
          mode={modal.mode}
          role={role}
          itemId={modal.itemId}
          onClose={() => setModal(null)}
          onSaved={() => router.refresh()}
        />
      ) : null}
      <CatalogueModal open={catalogueOpen} selection={selected} role={role} onClose={() => setCatalogueOpen(false)} onSaved={() => {dispatch({type:"clear"});router.refresh();}} />
      {shareOpen ? <ShareModal items={shareItems} open onClose={()=>setShareOpen(false)}/> : null}
    </>
  );
}
