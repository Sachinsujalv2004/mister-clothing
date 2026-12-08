import {notFound} from "next/navigation";
import Link from "next/link";
import {requireSession} from "@/auth/session";
import {getCatalogue} from "@/repositories/catalogues";
import {stockCardsByIds} from "@/services/stock-cards";
import {CatalogueDetail} from "@/components/catalogue-detail";
export default async function Page({params}:{params:Promise<{catalogueId:string}>}){
  const session=await requireSession();if(!session)return null;
  const {catalogueId}=await params,result=await getCatalogue(session.workspaceId,catalogueId) as Record<string,unknown>|null;
  if(!result||result.archived)notFound();
  const entries=(result.entries||[]) as {itemId:string}[],items=await stockCardsByIds(session.workspaceId,entries.map(entry=>entry.itemId));
  return <><Link className="back-link" href="/catalogues">← Saved catalogues</Link><header className="page-header"><div><p className="eyebrow">MISTER CLOTHING · SAVED CATALOGUE</p><h1>{String(result.title)}</h1><p className="page-intro">{items.length} available styles · revision {String(result.revision)}</p></div></header><CatalogueDetail introduction={String(result.introduction||"")} items={items} canManage={session.role!=="salesperson"} revision={Number(result.revision)} catalogueId={catalogueId}/></>;
}
