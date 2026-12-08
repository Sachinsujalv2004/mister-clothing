import { GetCommand } from "@aws-sdk/lib-dynamodb";
import { HeadBucketCommand, HeadObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { dynamo } from "@/aws/dynamo/client";
import { parseEnv } from "@/config/env";

export type HealthState="Connected"|"Degraded"|"Not connected"|"Not configured";
export type ServiceHealth={service:"DynamoDB"|"S3";state:HealthState;latency:string;checkedAt:string;message?:string};
export const redactHealthError=(_error:unknown)=>"Check production AWS permissions or resource configuration.";
export const latencyBand=(ms:number)=>ms<100?"under 100 ms":ms<=500?"100–500 ms":"over 500 ms";
export function validateBudget(value:number){if(!Number.isInteger(value)||value<5||value>500)throw new Error("Budget must be a whole dollar amount from 5 to 500");return value;}

let cached:{expires:number;value:ServiceHealth[]}|undefined;
export async function infrastructureHealth(workspaceId:string){if(cached&&cached.expires>Date.now())return cached.value;const env=parseEnv(),checkedAt=new Date().toISOString();const checks:Promise<ServiceHealth>[]=[(async()=>{if(!env.G2W_WORKSPACES_TABLE)return{service:"DynamoDB",state:"Not configured",latency:"—",checkedAt} as ServiceHealth;const start=performance.now();try{await dynamo().send(new GetCommand({TableName:env.G2W_WORKSPACES_TABLE,Key:{pk:`WORKSPACE#${workspaceId}`,sk:"HEALTH"},ConsistentRead:true,ProjectionExpression:"pk"}));return{service:"DynamoDB",state:"Connected",latency:latencyBand(performance.now()-start),checkedAt} as ServiceHealth;}catch(error){return{service:"DynamoDB",state:"Not connected",latency:latencyBand(performance.now()-start),checkedAt,message:redactHealthError(error)} as ServiceHealth;}})(),(async()=>{if(!env.G2W_BUCKET)return{service:"S3",state:"Not configured",latency:"—",checkedAt} as ServiceHealth;const start=performance.now(),s3=new S3Client({region:env.AWS_REGION});try{await s3.send(new HeadBucketCommand({Bucket:env.G2W_BUCKET}));await s3.send(new HeadObjectCommand({Bucket:env.G2W_BUCKET,Key:"health/ready"}));return{service:"S3",state:"Connected",latency:latencyBand(performance.now()-start),checkedAt} as ServiceHealth;}catch(error){return{service:"S3",state:"Not connected",latency:latencyBand(performance.now()-start),checkedAt,message:redactHealthError(error)} as ServiceHealth;}})()];const value=await Promise.all(checks);cached={value,expires:Date.now()+60_000};return value;}
