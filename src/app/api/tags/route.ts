import { NextResponse } from "next/server";
import { requireSession } from "@/auth/session";
import { listTags } from "@/repositories/tags";
export async function GET(){const session=await requireSession();if(!session)return NextResponse.json({error:"Unauthorized"},{status:401});return NextResponse.json({tags:await listTags(session.workspaceId)});}
