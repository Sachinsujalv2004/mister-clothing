import {notFound} from "next/navigation";
import {requireSession} from "@/auth/session";
import {getStock} from "@/repositories/inventory";
import {signImageRead} from "@/aws/s3/uploads";
import {ImageCarousel,type CarouselImage} from "@/components/image-carousel";
import {ImageUploader} from "@/components/image-uploader";
import {StockDialogLauncher} from "@/components/stock-dialog-launcher";
export default async function StockDetail({params}:{params:Promise<{itemId:string}>}){
  const session=await requireSession();if(!session)return null;
  const {itemId}=await params,records=await getStock(session.workspaceId,itemId),item=records.find(record=>record.entity==="item");
  if(!item||item.archived)notFound();
  const images:CarouselImage[]=await Promise.all(records.filter(record=>record.entity==="image"&&record.status==="ready"&&record.displayKey).map(async record=>({id:String(record.imageId),url:await signImageRead(String(record.displayKey)),alt:`${String(item.name)} product image`})));
  return <><header className="page-header"><div><p className="eyebrow">{String(item.brand)} · {String(item.sku)}</p><h1>{String(item.name)}</h1></div>{session.role!=="salesperson"?<div className="detail-actions"><ImageUploader itemId={itemId}/><StockDialogLauncher role={session.role} itemId={itemId}/></div>:null}</header><div className="detail-grid"><ImageCarousel images={images}/><section className="detail-copy"><h2>Stock details</h2><p>{String(item.description||"")}</p><dl><dt>Brand</dt><dd>{String(item.brand)}</dd><dt>Category</dt><dd>{String(item.category)}</dd><dt>Fabric</dt><dd>{String(item.fabric||"—")}</dd><dt>Available</dt><dd>{String(item.quantity)} pieces</dd><dt>MOQ</dt><dd>{String(item.moq)}</dd><dt>Price</dt><dd>₹{Number(item.price).toLocaleString("en-IN")}</dd></dl></section></div></>;
}
