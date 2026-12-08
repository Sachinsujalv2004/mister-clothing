import { requireSession } from "@/auth/session";
import { OrganizeManager } from "@/components/organize-manager";
import { listCollections } from "@/repositories/collections";
import { listTags } from "@/repositories/tags";

export default async function OrganizePage() {
  const session = await requireSession();
  if (!session) return null;

  let tags: Awaited<ReturnType<typeof listTags>> = [];
  let collections: Awaited<ReturnType<typeof listCollections>> = [];
  try {
    [tags, collections] = await Promise.all([listTags(session.workspaceId), listCollections(session.workspaceId)]);
  } catch {}

  return <>
    <header className="page-header">
      <div>
        <p className="eyebrow">ORGANISE STOCK</p>
        <h1>Tags & collections</h1>
        <p className="page-intro">Tags describe stock. Collections turn those labels and selected styles into reusable groups.</p>
      </div>
    </header>
    <OrganizeManager tags={tags} role={session.role} collections={collections.map(collection => ({
      collectionId: String(collection.collectionId),
      name: String(collection.name),
      description: String(collection.description ?? ""),
      itemCount: Number(collection.itemCount ?? 0),
      revision: Number(collection.revision),
    }))}/>
  </>;
}
