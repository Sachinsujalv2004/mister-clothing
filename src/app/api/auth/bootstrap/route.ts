import { NextResponse } from "next/server";
import { parseEnv } from "@/config/env";
import { validateRecoveryKey } from "@/auth/auth";
import { bootstrapOwner } from "@/repositories/identity";
import { clientIp, consumeRateLimit } from "@/security/rate-limit";
import { requireSameOrigin } from "@/security/origin";
import { writeAudit } from "@/repositories/audit";

export async function POST(request:Request) {
  try{requireSameOrigin(request);await consumeRateLimit({kind:"bootstrap-ip",subject:clientIp(request)});}catch{return NextResponse.redirect(new URL("/bootstrap?error=unavailable",request.url),303);}
  const form=await request.formData(), supplied=String(form.get("recoveryKey")??""), password=String(form.get("password")??""), expected=parseEnv().OWNER_RECOVERY_KEY;
  if(!expected||!validateRecoveryKey(expected,supplied)){await writeAudit({workspaceId:"SYSTEM",action:"auth.bootstrap",outcome:"denied"});return NextResponse.redirect(new URL("/bootstrap?error=invalid",request.url),303);}
  try { const owner=await bootstrapOwner(password);await writeAudit({workspaceId:owner.workspaceId,actorUserId:owner.userId,action:"auth.bootstrap",outcome:"allowed"});return NextResponse.redirect(new URL("/login?ready=1",request.url),303); }
  catch { return NextResponse.redirect(new URL("/bootstrap?error=unavailable",request.url),303); }
}
