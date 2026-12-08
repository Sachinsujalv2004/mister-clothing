import {requireSession} from "@/auth/session";
import {listStock} from "@/repositories/inventory";

export async function GET(){
  const session=await requireSession();if(!session)return Response.json({error:"Unauthorized"},{status:401});
  try{const items=await listStock(session.workspaceId),categories=[...new Set(items.map(item=>String(item.category||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));return Response.json({categories});}
  catch{return Response.json({error:"Could not load categories"},{status:503});}
}
