import { NextResponse } from "next/server";
import { authenticate, createSession } from "@/repositories/identity";
import { SESSION_COOKIE } from "@/auth/session";
import { clientIp, consumeRateLimit } from "@/security/rate-limit";
import { requireSameOrigin } from "@/security/origin";
import { writeAudit } from "@/repositories/audit";

export async function POST(request:Request) {
  try{requireSameOrigin(request);}catch{return NextResponse.json({error:"Invalid request"},{status:403});}
  const form=await request.formData(), username=String(form.get("username")??""), password=String(form.get("password")??"");
  try{
    await Promise.all([consumeRateLimit({kind:"login-ip",subject:clientIp(request)}),consumeRateLimit({kind:"login-username",subject:username.normalize("NFKC").trim().toLowerCase()})]);
    const user=await authenticate(username,password);
    if(!user){await writeAudit({workspaceId:"SYSTEM",action:"auth.login",outcome:"denied",details:{username}});return NextResponse.redirect(new URL("/login?error=invalid",request.url),303);}
    const session=await createSession(user), response=NextResponse.redirect(new URL("/stock",request.url),303);
    await writeAudit({workspaceId:user.workspaceId,actorUserId:user.userId,action:"auth.login",outcome:"allowed"});
    response.cookies.set(SESSION_COOKIE,session.token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",expires:new Date(session.expiresAt)}); return response;
  }catch{return NextResponse.redirect(new URL("/login?error=unavailable",request.url),303);}
}
