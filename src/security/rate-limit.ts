import { createHash } from "node:crypto";
import { UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { dynamo } from "@/aws/dynamo/client";
import { parseEnv } from "@/config/env";

export type RateLimitKind="login-ip"|"login-username"|"bootstrap-ip"|"recovery-ip"|"user-create"|"export-workspace"|"mutation-user";
const policies:Record<RateLimitKind,{limit:number;windowSeconds:number}>={
  "login-ip":{limit:10,windowSeconds:900},"login-username":{limit:5,windowSeconds:900},
  "bootstrap-ip":{limit:5,windowSeconds:3600},"recovery-ip":{limit:5,windowSeconds:3600},
  "user-create":{limit:20,windowSeconds:86400},"export-workspace":{limit:20,windowSeconds:3600},
  "mutation-user":{limit:120,windowSeconds:60}
};
export const rateLimitPolicy=(kind:RateLimitKind)=>policies[kind];
export function rateLimitRecord(input:{kind:RateLimitKind;subject:string;nowMs?:number}){
  const now=Math.floor((input.nowMs??Date.now())/1000), policy=policies[input.kind], windowStart=Math.floor(now/policy.windowSeconds)*policy.windowSeconds;
  const digest=createHash("sha256").update(input.subject).digest("hex");
  return{pk:`LIMIT#${input.kind}#${digest}`,sk:`WINDOW#${windowStart}`,ttl:windowStart+policy.windowSeconds*2,limit:policy.limit};
}
export async function consumeRateLimit(input:{kind:RateLimitKind;subject:string;nowMs?:number}){
  const table=parseEnv().G2W_RATE_LIMITS_TABLE;if(!table)throw new Error("Rate limiting is not configured");
  const record=rateLimitRecord(input);
  try{await dynamo().send(new UpdateCommand({TableName:table,Key:{pk:record.pk,sk:record.sk},UpdateExpression:"SET #count=if_not_exists(#count,:zero)+:one, #ttl=:ttl",ConditionExpression:"attribute_not_exists(#count) OR #count < :limit",ExpressionAttributeNames:{"#count":"count","#ttl":"ttl"},ExpressionAttributeValues:{":zero":0,":one":1,":ttl":record.ttl,":limit":record.limit}}));}
  catch{throw new Error("Rate limit exceeded");}
}
export function clientIp(request:Request){return request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()||request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"unknown";}
