import {getStock} from "@/repositories/inventory";
import {normalizeStockItems,type StockView} from "@/domain/stock-view";
import {signImageRead} from "@/aws/s3/uploads";

export async function stockCardsForRows(workspaceId:string,rows:Record<string,unknown>[]):Promise<StockView[]>{
  const normalized=normalizeStockItems(rows);
  return Promise.all(normalized.map(async(item,index)=>{
    const source=rows[index];let key=source.coverImageKey;
    if(!key){const records=await getStock(workspaceId,item.itemId);key=records.filter(record=>record.entity==="image"&&record.status==="ready"&&record.displayKey).sort((a,b)=>Number(a.sortOrder??Number.MAX_SAFE_INTEGER)-Number(b.sortOrder??Number.MAX_SAFE_INTEGER)||String(a.createdAt??a.sk).localeCompare(String(b.createdAt??b.sk)))[0]?.displayKey;}
    return{...item,description:String(source.description||""),coverUrl:key?await signImageRead(String(key)):undefined};
  }));
}
export async function stockCardsByIds(workspaceId:string,ids:string[]):Promise<StockView[]>{
  const rows=await Promise.all([...new Set(ids)].map(async itemId=>{
    const records=await getStock(workspaceId,itemId),profile=records.find(row=>row.entity==="item"&&!row.archived);
    if(!profile)return null;
    const image=records.filter(row=>row.entity==="image"&&row.status==="ready"&&row.displayKey).sort((a,b)=>Number(a.sortOrder??Number.MAX_SAFE_INTEGER)-Number(b.sortOrder??Number.MAX_SAFE_INTEGER)||String(a.createdAt??a.sk).localeCompare(String(b.createdAt??b.sk)))[0];
    const [item]=normalizeStockItems([{...profile,itemId}]);
    return{...item,description:String(profile.description||""),coverUrl:image?await signImageRead(String(image.displayKey)):profile.coverImageKey?await signImageRead(String(profile.coverImageKey)):undefined};
  }));
  return rows.filter((row):row is NonNullable<typeof row>=>row!==null);
}
