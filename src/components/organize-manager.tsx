"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { canManageCollections } from "@/domain/collections";
import type { Role } from "@/domain/security";
import { useRouter } from "next/navigation";
import { CollectionModal } from "./collection-modal";
import { Trash2 } from "./icons";
type Tag = { displayName: string; normalizedName: string; itemCount: number };
type Collection = {
  collectionId: string;
  name: string;
  description: string;
  itemCount: number;
  revision: number;
};
export function OrganizeManager({
  tags,
  collections,
  role,
}: {
  tags: Tag[];
  collections: Collection[];
  role: Role;
}) {
  const router=useRouter(),[collectionOpen,setCollectionOpen]=useState(false);
  const [message, setMessage] = useState("");
  const [deletingId, setDeletingId] = useState<string>();
  const [deletedIds, setDeletedIds] = useState<Set<string>>(() => new Set());
  const collectionsHeading = useRef<HTMLHeadingElement>(null);
  const manage = canManageCollections(role);
  const visibleCollections = collections.filter(collection => !deletedIds.has(collection.collectionId));

  async function deleteCollection(collection: Collection) {
    if (!window.confirm(`Delete “${collection.name}”? The stock in this collection will stay in your library.`)) return;

    setDeletingId(collection.collectionId);
    setMessage("");
    try {
      const response = await fetch(`/api/collections/${encodeURIComponent(collection.collectionId)}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ expectedRevision: collection.revision }),
      });
      if (!response.ok) {
        if (response.status === 409) {
          router.refresh();
          throw new Error("Could not delete the collection. The list was refreshed. Please try again.");
        }
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || "Could not delete the collection. Please try again.");
      }
      collectionsHeading.current?.focus();
      setDeletedIds(previous => new Set(previous).add(collection.collectionId));
      setMessage(`“${collection.name}” was deleted.`);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not delete the collection. Please try again.");
    } finally {
      setDeletingId(undefined);
    }
  }
  return (
    <>
      <div className="organize-grid">
        <section className="panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">TAGS</p>
              <h2>Flexible labels</h2>
            </div>
            <span>{tags.length}</span>
          </div>
          {tags.length ? (
            <div className="tag-list">
              {tags.map((t) => (
                <Link className="organize-stock-link" href={`/stock?tag=${encodeURIComponent(t.normalizedName)}`} key={t.normalizedName}>
                  <strong>{t.displayName}</strong>
                  <span>{t.itemCount} styles</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="muted">Tags appear here when added to stock.</p>
          )}
        </section>
        <section className="panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">COLLECTIONS</p>
              <h2 ref={collectionsHeading} tabIndex={-1}>Reusable groupings</h2>
            </div>
            <span>{visibleCollections.length}</span>
          </div>
          {visibleCollections.map((c) => (
            <div className="collection-row" key={c.collectionId}>
              <Link className="collection-stock-link organize-stock-link" href={`/stock?collection=${encodeURIComponent(c.collectionId)}`}>
                <div>
                  <strong>{c.name}</strong>
                  <p>{c.description || "A reusable stock grouping"}</p>
                </div>
                <span>{c.itemCount} rules</span>
              </Link>
              {manage && (
                <button
                  type="button"
                  className="button collection-delete"
                  aria-label={deletingId === c.collectionId ? `Deleting collection ${c.name}` : `Delete collection ${c.name}`}
                  disabled={deletingId !== undefined}
                  onClick={() => deleteCollection(c)}
                >
                  <Trash2 size={17} aria-hidden="true"/>
                </button>
              )}
            </div>
          ))}
          {!visibleCollections.length && (
            <p className="muted">Group stock by tags or individual styles.</p>
          )}
          {manage && <button className="button" onClick={()=>setCollectionOpen(true)}>Create collection</button>}
        </section>
      </div>
      <div role="status">{message && <div className="toast">{message}</div>}</div>
      <CollectionModal open={collectionOpen} role={role} onClose={()=>setCollectionOpen(false)} onSaved={()=>router.refresh()}/>
    </>
  );
}
