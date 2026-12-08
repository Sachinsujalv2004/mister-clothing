import {requireSession} from "@/auth/session";
import {deleteRole,saveRole} from "@/repositories/roles";
import {requireSameOrigin} from "@/security/origin";
import {listTeam} from "@/repositories/identity";
type Context={params:Promise<{roleId:string}>};
export async function PATCH(request:Request,{params}:Context){const session=await requireSession();if(!session||session.role!=="owner")return Response.json({error:"Forbidden"},{status:403});try{requireSameOrigin(request);const {roleId}=await params;return Response.json({role:await saveRole(session.workspaceId,roleId,await request.json())});}catch(error){return Response.json({error:error instanceof Error?error.message:"Could not update role"},{status:400});}}
export async function DELETE(request:Request,{params}:Context){const session=await requireSession();if(!session||session.role!=="owner")return Response.json({error:"Forbidden"},{status:403});try{requireSameOrigin(request);const {roleId}=await params;if((await listTeam(session.workspaceId)).some(user=>user.role===roleId))return Response.json({error:"Reassign users before deleting this role"},{status:409});await deleteRole(session.workspaceId,roleId);return Response.json({ok:true});}catch(error){return Response.json({error:error instanceof Error?error.message:"Could not delete role"},{status:400});}}
