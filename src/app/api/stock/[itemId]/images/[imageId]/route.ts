import {requireSession} from "@/auth/session";
import {deleteStockImage,getStock} from "@/repositories/inventory";
import {readPrivateImage} from "@/aws/s3/uploads";
import {canAccess} from "@/domain/roles";
import {requireSameOrigin} from "@/security/origin";

export async function GET(_:Request,{params}:{params:Promise<{itemId:string;imageId:string}>}){
  const session=await requireSession();
  if(!session)return Response.json({error:"Unauthorized"},{status:401});
  const {itemId,imageId}=await params;
  try{
    const rows=await getStock(session.workspaceId,itemId),profile=rows.find(row=>row.entity==="item"),image=rows.find(row=>row.entity==="image"&&row.imageId===imageId&&row.status==="ready");
    if(!profile||profile.archived||!image?.displayKey)return Response.json({error:"Photo not found"},{status:404});
    const {body,contentType}=await readPrivateImage(String(image.displayKey));
    if(!["image/jpeg","image/png","image/webp"].includes(contentType)){await body.cancel();return Response.json({error:"Unsupported photo format"},{status:415});}
    const extension=contentType==="image/png"?"png":contentType==="image/webp"?"webp":"jpg";
    const name=String(profile.sku||"stock").replace(/[^a-zA-Z0-9_-]/g,"_").slice(0,80);
    return new Response(body,{headers:{"Content-Type":contentType,"Content-Disposition":`attachment; filename="${name}-${imageId.replace(/[^a-zA-Z0-9_-]/g,"_")}.${extension}"`,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  }catch{return Response.json({error:"Could not download this photo. Please retry."},{status:503});}
}

export async function DELETE(request: Request, { params }: { params: Promise<{ itemId: string; imageId: string }> }) {
  const session = await requireSession();
  if (!session) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (!canAccess(session,"photos","delete")) return Response.json({ error: "Forbidden" }, { status: 403 });

  try {
    requireSameOrigin(request);
  } catch {
    return Response.json({ error: "Invalid request origin" }, { status: 403 });
  }

  const { itemId, imageId } = await params;
  try {
    const deleted = await deleteStockImage(session.workspaceId, itemId, imageId);
    if (!deleted) return Response.json({ error: "Stock item not found" }, { status: 404 });
    return new Response(null, { status: 204 });
  } catch (error) {
    const diagnosticCode = error instanceof Error && /^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(error.name)
      ? error.name
      : "UnknownError";
    console.error("Stock photo deletion failed", { itemId, imageId, diagnosticCode });
    return Response.json({ error: "Could not delete this photo. Please retry.", diagnosticCode }, { status: 503 });
  }
}
