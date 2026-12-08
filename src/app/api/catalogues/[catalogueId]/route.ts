import {requireSession} from "@/auth/session";
import {catalogueInputSchema} from "@/domain/catalogues";
import {canAccess} from "@/domain/roles";
import {archiveCatalogue,getCatalogue,updateCatalogue} from "@/repositories/catalogues";
import {requireSameOrigin} from "@/security/origin";
import {consumeRateLimit} from "@/security/rate-limit";
import {writeAudit} from "@/repositories/audit";
type Context={params:Promise<{catalogueId:string}>};
export async function GET(_:Request,{params}:Context){
  const session=await requireSession();if(!session)return Response.json({error:"Unauthorized"},{status:401});
  const {catalogueId}=await params,catalogue=await getCatalogue(session.workspaceId,catalogueId) as Record<string,unknown>|null;
  return catalogue&&!catalogue.archived?Response.json({catalogue}):Response.json({error:"Not found"},{status:404});
}
export async function PATCH(request:Request,{params}:Context){
  const session=await requireSession();if(!session)return Response.json({error:"Unauthorized"},{status:401});if(!canAccess(session,"catalogues","update"))return Response.json({error:"Forbidden"},{status:403});
  try{requireSameOrigin(request);await consumeRateLimit({kind:"mutation-user",subject:session.userId});const body=await request.json(),parsed=catalogueInputSchema.safeParse(body);if(!parsed.success||!Number.isSafeInteger(body.expectedRevision)||body.expectedRevision<1)return Response.json({error:"Invalid catalogue details or revision"},{status:400});const {catalogueId}=await params,catalogue=await updateCatalogue(session.workspaceId,catalogueId,parsed.data,body.expectedRevision);await writeAudit({workspaceId:session.workspaceId,actorUserId:session.userId,action:"catalogue.update",outcome:"allowed",details:{catalogueId}});return Response.json({catalogue});}
  catch{return Response.json({error:"Could not update catalogue. It may have changed; refresh and try again."},{status:409});}
}
export async function DELETE(request:Request,{params}:Context){
  const session=await requireSession();if(!session)return Response.json({error:"Unauthorized"},{status:401});if(!canAccess(session,"catalogues","delete"))return Response.json({error:"Forbidden"},{status:403});
  try{requireSameOrigin(request);await consumeRateLimit({kind:"mutation-user",subject:session.userId});const {expectedRevision}=await request.json();if(!Number.isSafeInteger(expectedRevision)||expectedRevision<1)return Response.json({error:"Invalid catalogue revision"},{status:400});const {catalogueId}=await params;await archiveCatalogue(session.workspaceId,catalogueId,expectedRevision);await writeAudit({workspaceId:session.workspaceId,actorUserId:session.userId,action:"catalogue.delete",outcome:"allowed",details:{catalogueId}});return Response.json({ok:true});}
  catch{return Response.json({error:"Could not delete catalogue. Refresh and try again."},{status:409});}
}
