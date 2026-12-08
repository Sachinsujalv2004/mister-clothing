import {requireSession} from "@/auth/session";
import {reorderStockImages} from "@/repositories/inventory";
import {requireSameOrigin} from "@/security/origin";
import {z} from "zod";
import {canAccess} from "@/domain/roles";

const schema=z.object({imageIds:z.array(z.string().min(1))});
export async function PATCH(request:Request,{params}:{params:Promise<{itemId:string}>}){
  const session=await requireSession();if(!session)return Response.json({error:"Unauthorized"},{status:401});
  if(!canAccess(session,"photos","update"))return Response.json({error:"Forbidden"},{status:403});
  try{requireSameOrigin(request);const parsed=schema.safeParse(await request.json());if(!parsed.success)return Response.json({error:"Invalid photo order"},{status:400});const{itemId}=await params;await reorderStockImages(session.workspaceId,itemId,parsed.data.imageIds);return Response.json({ok:true});}
  catch(error){return Response.json({error:error instanceof Error?error.message:"Could not reorder photos"},{status:409});}
}
