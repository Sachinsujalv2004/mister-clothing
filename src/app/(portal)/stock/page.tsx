import Link from "next/link";
import {requireSession} from "@/auth/session";
import {listStock,listStockByTag} from "@/repositories/inventory";
import {getCatalogue,listCatalogues} from "@/repositories/catalogues";
import {resolveCollectionItems} from "@/repositories/collections";
import {stockCardsByIds,stockCardsForRows} from "@/services/stock-cards";
import {StockLibraryClient} from "@/components/stock-library-client";
type Params=Record<string,string|string[]|undefined>;
async function loadSelection(workspaceId:string,tag:string,collectionId:string,catalogueId:string){
  if(collectionId){const collection=await resolveCollectionItems(workspaceId,collectionId);return{label:`Collection: ${collection.name}`,items:await stockCardsByIds(workspaceId,collection.items)};}
  if(catalogueId){
    const catalogue=await getCatalogue(workspaceId,catalogueId) as Record<string,unknown>|null;
    if(!catalogue||catalogue.archived)throw new Error("Catalogue not found");
    return{label:`Catalogue: ${String(catalogue.title)}`,items:await stockCardsByIds(workspaceId,((catalogue.entries||[]) as {itemId:string}[]).map(entry=>entry.itemId))};
  }
  const rows=tag?await listStockByTag(workspaceId,tag):await listStock(workspaceId),items=await stockCardsForRows(workspaceId,rows);
  return{label:tag?`Tag: ${items.flatMap(item=>item.tags).find(value=>value.toLocaleLowerCase("en-IN")===tag.toLocaleLowerCase("en-IN"))||tag}`:"",items};
}
export default async function StockPage({searchParams}:{searchParams?:Promise<Params>}={}){
  const session=await requireSession();if(!session)return null;
  const params=await searchParams||{},tag=typeof params.tag==="string"?params.tag:"",collectionId=typeof params.collection==="string"?params.collection:"",catalogueId=typeof params.catalogue==="string"?params.catalogue:"";
  let data:(Awaited<ReturnType<typeof loadSelection>>&{catalogueCount:number})|null=null;
  try{const [selection,catalogues]=await Promise.all([loadSelection(session.workspaceId,tag,collectionId,catalogueId),listCatalogues(session.workspaceId)]);data={...selection,catalogueCount:catalogues.length};}catch{}
  if(!data)return <section className="notice"><h2>Stock workspace unavailable</h2><p>This selection could not be loaded. Check your connection and try again.</p><Link href="/stock">View all stock</Link></section>;
  const library=<StockLibraryClient key={`${tag}:${collectionId}:${catalogueId}`} items={data.items} catalogueCount={data.catalogueCount} role={session.role} initialSelectedIds={catalogueId&&params.select==="1"?data.items.map(item=>item.itemId):[]}/>;
  return data.label?<><section className="stock-scope-banner"><div><strong>{data.label}</strong><span>{data.items.length} available {data.items.length===1?"style":"styles"}</span></div><Link href="/stock">View all stock</Link></section>{library}</>:library;
}
