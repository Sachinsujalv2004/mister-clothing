import { NextResponse } from "next/server";
import { requireSession } from "@/auth/session";
import { canAccess } from "@/domain/roles";
import { stockInputSchema } from "@/domain/stock";
import { createStock, listStockPage } from "@/repositories/inventory";
import { requireSameOrigin } from "@/security/origin";
import { consumeRateLimit } from "@/security/rate-limit";
import { writeAudit } from "@/repositories/audit";

export async function GET(request:Request) { const session=await requireSession(); if(!session)return NextResponse.json({error:"Unauthorized"},{status:401});if(!canAccess(session,"stock","read"))return NextResponse.json({error:"Forbidden"},{status:403});const url=new URL(request.url);try{return NextResponse.json(await listStockPage({workspaceId:session.workspaceId,limit:Number(url.searchParams.get("limit")||24),cursor:url.searchParams.get("cursor")||undefined}));}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Invalid request"},{status:400});} }
export async function POST(request:Request) { const session=await requireSession(); if(!session)return NextResponse.json({error:"Unauthorized"},{status:401}); if(!canAccess(session,"stock","create"))return NextResponse.json({error:"Forbidden"},{status:403});try{requireSameOrigin(request);await consumeRateLimit({kind:"mutation-user",subject:session.userId});const parsed=stockInputSchema.safeParse(await request.json()); if(!parsed.success)return NextResponse.json({error:"Invalid stock details",issues:parsed.error.flatten().fieldErrors},{status:400});const item=await createStock(session.workspaceId,parsed.data);await writeAudit({workspaceId:session.workspaceId,actorUserId:session.userId,action:"stock.create",outcome:"allowed",details:{itemId:item.id}});return NextResponse.json({item},{status:201});}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Stock creation failed"},{status:400});} }
