import {cookies} from "next/headers";
import {NextResponse} from "next/server";
import {SESSION_COOKIE} from "@/auth/session";
import {revokeSession} from "@/repositories/identity";
import {requireSameOrigin} from "@/security/origin";
export async function POST(request:Request){
  try{requireSameOrigin(request);}catch{return NextResponse.json({error:"Invalid request origin"},{status:403});}
  const token=(await cookies()).get(SESSION_COOKIE)?.value;
  try{if(token)await revokeSession(token);}catch{return NextResponse.json({error:"Could not log out. Please try again."},{status:503});}
  const response=NextResponse.json({ok:true});
  response.cookies.set(SESSION_COOKIE,"",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:0,expires:new Date(0)});
  response.headers.set("Cache-Control","no-store");
  return response;
}
