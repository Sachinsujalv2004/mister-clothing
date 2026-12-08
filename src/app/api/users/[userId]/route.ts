import {requireSession} from "@/auth/session";
import {teamUserInputSchema,TeamUserError} from "@/domain/team-users";
import {updateTeamUser,deleteTeamUser} from "@/repositories/identity";
import {requireSameOrigin} from "@/security/origin";
import {consumeRateLimit} from "@/security/rate-limit";
import {writeAudit} from "@/repositories/audit";
import {canAccess} from "@/domain/roles";
type Context={params:Promise<{userId:string}>};
export async function PATCH(request:Request,{params}:Context){
  const session=await requireSession();if(!session)return Response.json({error:"Unauthorized"},{status:401});
  if(!canAccess(session,"team","update"))return Response.json({error:"Forbidden"},{status:403});
  try{requireSameOrigin(request);await consumeRateLimit({kind:"mutation-user",subject:session.userId});const parsed=teamUserInputSchema.safeParse(await request.json());if(!parsed.success)return Response.json({error:parsed.error.issues[0]?.message||"Invalid user details"},{status:400});const {userId}=await params,user=await updateTeamUser(session,userId,parsed.data);await writeAudit({workspaceId:session.workspaceId,actorUserId:session.userId,action:"user.update",outcome:"allowed",details:{userId,role:user.role}});return Response.json({user});}
  catch(error){return Response.json({error:error instanceof TeamUserError?error.message:"Could not update the user. The username may be taken or the account changed; refresh and retry."},{status:error instanceof TeamUserError?error.status:409});}
}
export async function DELETE(request:Request,{params}:Context){
  const session=await requireSession();if(!session)return Response.json({error:"Unauthorized"},{status:401});
  if(!canAccess(session,"team","delete"))return Response.json({error:"Forbidden"},{status:403});
  try{requireSameOrigin(request);await consumeRateLimit({kind:"mutation-user",subject:session.userId});const {userId}=await params;await deleteTeamUser(session,userId);await writeAudit({workspaceId:session.workspaceId,actorUserId:session.userId,action:"user.delete",outcome:"allowed",details:{userId}});return Response.json({ok:true});}
  catch(error){return Response.json({error:error instanceof TeamUserError?error.message:"Could not delete the user. Refresh and try again."},{status:error instanceof TeamUserError?error.status:409});}
}
