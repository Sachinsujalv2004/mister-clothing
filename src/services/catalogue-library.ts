import {getCatalogue,listCatalogues} from "@/repositories/catalogues";
import {stockCardsByIds} from "./stock-cards";
import type {StockView} from "@/domain/stock-view";
export type CatalogueCardData={catalogueId:string;title:string;introduction:string;itemCount:number;revision:number;items:StockView[]};
export async function loadCatalogueCards(workspaceId:string):Promise<CatalogueCardData[]>{
  const headers=await listCatalogues(workspaceId);
  const details=await Promise.all(headers.map(header=>getCatalogue(workspaceId,String(header.catalogueId))));
  const catalogues=details.filter((detail):detail is NonNullable<typeof detail>=>detail!==null).map(detail=>detail as Record<string,unknown>);
  const ids=catalogues.flatMap(catalogue=>((catalogue.entries||[]) as {itemId:string}[]).map(entry=>entry.itemId));
  const stock=new Map((await stockCardsByIds(workspaceId,ids)).map(item=>[item.itemId,item]));
  return catalogues.filter(catalogue=>!catalogue.archived).map(catalogue=>{
    const entries=(catalogue.entries||[]) as {itemId:string}[];
    return{catalogueId:String(catalogue.catalogueId),title:String(catalogue.title),introduction:String(catalogue.introduction||""),itemCount:entries.length,revision:Number(catalogue.revision),items:entries.map(entry=>stock.get(entry.itemId)).filter((item):item is StockView=>Boolean(item))};
  });
}
