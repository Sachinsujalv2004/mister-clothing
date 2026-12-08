import {requireSession} from "@/auth/session";
import {listRoles,saveRole} from "@/repositories/roles";
import {newId} from "@/domain/security";
import {requireSameOrigin} from "@/security/origin";
export async function GET(){const session=await requireSession();if(!session||session.role!=="owner")return Response.json({error:"Forbidden"},{status:403});return Response.json({roles:await listRoles(session.workspaceId)});}
export async function POST(request:Request){const session=await requireSession();if(!session||session.role!=="owner")return Response.json({error:"Forbidden"},{status:403});try{requireSameOrigin(request);const body=await request.json(),slug=String(body.name??"").toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,28),role=await saveRole(session.workspaceId,`${slug||"role"}-${newId().slice(-6)}`,body);return Response.json({role},{status:201});}catch(error){return Response.json({error:error instanceof Error?error.message:"Could not create role"},{status:400});}}
