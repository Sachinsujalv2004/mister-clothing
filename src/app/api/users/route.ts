import {NextResponse} from "next/server";
import {z} from "zod";
import {requireSession} from "@/auth/session";
import {canAccess} from "@/domain/roles";
import {createTeamUser,listTeam} from "@/repositories/identity";
import {requireSameOrigin} from "@/security/origin";
import {consumeRateLimit} from "@/security/rate-limit";
import {writeAudit} from "@/repositories/audit";

const schema=z.object({username:z.string().min(3).max(40),displayName:z.string().trim().min(2).max(120),role:z.string().regex(/^[a-z0-9-]{2,40}$/).refine(role=>role!=="owner"),password:z.string().min(12).max(128)});
export async function GET(){const session=await requireSession();if(!session)return NextResponse.json({error:"Unauthorized"},{status:401});if(!canAccess(session,"team","read"))return NextResponse.json({error:"Forbidden"},{status:403});return NextResponse.json({users:await listTeam(session.workspaceId)});}
export async function POST(request:Request){
  const session=await requireSession();if(!session)return NextResponse.json({error:"Unauthorized"},{status:401});if(!canAccess(session,"team","create"))return NextResponse.json({error:"Forbidden"},{status:403});
  try{requireSameOrigin(request);await consumeRateLimit({kind:"user-create",subject:session.userId});const parsed=schema.safeParse(await request.json());if(!parsed.success)return NextResponse.json({error:"Invalid user details"},{status:400});const user=await createTeamUser(session,parsed.data);await writeAudit({workspaceId:session.workspaceId,actorUserId:session.userId,action:"user.create",outcome:"allowed",details:{userId:user.userId,role:user.role}});return NextResponse.json({user},{status:201});}
  catch{return NextResponse.json({error:"Could not create user. Username may already exist."},{status:409});}
}
