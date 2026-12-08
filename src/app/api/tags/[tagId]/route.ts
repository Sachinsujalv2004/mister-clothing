import { NextResponse } from "next/server";
import { requireSession } from "@/auth/session";
import { renameOrMergeTag } from "@/repositories/tags";
import { requireSameOrigin } from "@/security/origin";
import { consumeRateLimit } from "@/security/rate-limit";
import { writeAudit } from "@/repositories/audit";
export async function PATCH(request:Request,{params}:{params:Promise<{tagId:string}>}){const session=await requireSession();if(!session)return NextResponse.json({error:"Unauthorized"},{status:401});if(session.role==="salesperson")return NextResponse.json({error:"Forbidden"},{status:403});try{requireSameOrigin(request);await consumeRateLimit({kind:"mutation-user",subject:session.userId});const{tagId}=await params,{displayName}=await request.json(),result=await renameOrMergeTag(session.workspaceId,decodeURIComponent(tagId),String(displayName));await writeAudit({workspaceId:session.workspaceId,actorUserId:session.userId,action:"tag.rename",outcome:"allowed",details:{from:tagId,to:displayName}});return NextResponse.json(result);}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Tag update failed"},{status:400});}}
