import { NextResponse } from "next/server";
import { parseEnv } from "@/config/env";
import { validateRecoveryKey } from "@/auth/auth";
import { recoverOwner } from "@/repositories/identity";
import { clientIp, consumeRateLimit } from "@/security/rate-limit";
import { requireSameOrigin } from "@/security/origin";
import { writeAudit } from "@/repositories/audit";

export async function POST(request:Request) {
  try{requireSameOrigin(request);await consumeRateLimit({kind:"recovery-ip",subject:clientIp(request)});}catch{return NextResponse.redirect(new URL("/recover?error=unavailable",request.url),303);}
  const form=await request.formData(), supplied=String(form.get("recoveryKey")??""), password=String(form.get("password")??""), expected=parseEnv().OWNER_RECOVERY_KEY;
  if(!expected||!validateRecoveryKey(expected,supplied)){await writeAudit({workspaceId:"SYSTEM",action:"auth.recover",outcome:"denied"});return NextResponse.redirect(new URL("/recover?error=invalid",request.url),303);}
  try { await recoverOwner(password);await writeAudit({workspaceId:"SYSTEM",action:"auth.recover",outcome:"allowed"});return NextResponse.redirect(new URL("/login?recovered=1",request.url),303); }
  catch { return NextResponse.redirect(new URL("/recover?error=unavailable",request.url),303); }
}
