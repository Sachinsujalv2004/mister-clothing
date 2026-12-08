import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/auth/session";
import { canMutateStock, newId } from "@/domain/security";
import { quarantineKey, signQuarantineUpload, validateUpload } from "@/aws/s3/uploads";
import { reserveUpload } from "@/repositories/uploads";
import { getStock } from "@/repositories/inventory";
import { requireSameOrigin } from "@/security/origin";
import { writeAudit } from "@/repositories/audit";

const schema=z.object({itemId:z.string().uuid(),contentType:z.enum(["image/jpeg","image/png","image/webp"]),bytes:z.number().int().positive().max(8*1024*1024)});
export async function POST(request:Request){const session=await requireSession();if(!session)return NextResponse.json({error:"Unauthorized"},{status:401});if(!canMutateStock(session.role))return NextResponse.json({error:"Forbidden"},{status:403});try{requireSameOrigin(request);const parsed=schema.safeParse(await request.json());if(!parsed.success)return NextResponse.json({error:"Invalid upload request"},{status:400});const records=await getStock(session.workspaceId,parsed.data.itemId);if(!records.some(record=>record.entity==="item"))return NextResponse.json({error:"Stock item not found"},{status:404});const imageCount=records.filter(record=>record.entity==="image").length,valid=validateUpload({...parsed.data,imageCount,workspaceBytes:0,reservedBytes:0});if(!valid.ok)return NextResponse.json({error:valid.error},{status:400});const imageId=newId(),key=quarantineKey(session.workspaceId,parsed.data.itemId,imageId),upload=await signQuarantineUpload(key,parsed.data.contentType,parsed.data.bytes);await reserveUpload(session.workspaceId,parsed.data.bytes);await writeAudit({workspaceId:session.workspaceId,actorUserId:session.userId,action:"upload.intent",outcome:"allowed",details:{itemId:parsed.data.itemId,imageId,bytes:parsed.data.bytes}});return NextResponse.json({imageId,upload});}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Upload unavailable"},{status:400});}}
