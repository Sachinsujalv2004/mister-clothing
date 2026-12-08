import { PutCommand } from "@aws-sdk/lib-dynamodb";
import { dynamo } from "@/aws/dynamo/client";
import { parseEnv } from "@/config/env";
import { newId } from "@/domain/security";

type AuditInput={workspaceId:string;actorUserId?:string;action:string;outcome:"allowed"|"denied"|"failed";details?:Record<string,unknown>};
const blocked=new Set(["password","token","recoveryKey","secret","passwordHash","sessionToken"]);
export function auditRecord(input:AuditInput,now=new Date(),eventId=newId()){
  const details=Object.fromEntries(Object.entries(input.details??{}).filter(([key])=>!blocked.has(key)));
  return{pk:`WORKSPACE#${input.workspaceId}`,sk:`EVENT#${now.toISOString()}#${eventId}`,eventId,workspaceId:input.workspaceId,actorUserId:input.actorUserId,action:input.action,outcome:input.outcome,details,createdAt:now.toISOString(),ttl:Math.floor(now.getTime()/1000)+400*86400};
}
export async function writeAudit(input:AuditInput){const table=parseEnv().G2W_AUDIT_TABLE;if(!table)throw new Error("Audit logging is not configured");await dynamo().send(new PutCommand({TableName:table,Item:auditRecord(input)}));}
