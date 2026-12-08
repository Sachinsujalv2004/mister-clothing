import { InvokeCommand, LambdaClient } from "@aws-sdk/client-lambda";
import { UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { NextResponse } from "next/server";
import { requireSession } from "@/auth/session";
import { dynamo } from "@/aws/dynamo/client";
import { parseEnv } from "@/config/env";
import { verifyCurrentPassword } from "@/repositories/identity";
import { validateBudget } from "@/services/health";

export async function POST(request:Request){const session=await requireSession();if(!session||session.role!=="owner")return NextResponse.json({error:"Forbidden"},{status:403});const form=await request.formData(),password=String(form.get("password")??"");if(!await verifyCurrentPassword(session.userId,password))return NextResponse.redirect(new URL("/settings?budget=denied",request.url),303);let budget:number;try{budget=validateBudget(Number(form.get("budget")));}catch{return NextResponse.redirect(new URL("/settings?budget=invalid",request.url),303);}const env=parseEnv();if(!env.G2W_BUDGET_FUNCTION||!env.G2W_WORKSPACES_TABLE)return NextResponse.redirect(new URL("/settings?budget=not-configured",request.url),303);const lambda=new LambdaClient({region:env.AWS_REGION}),result=await lambda.send(new InvokeCommand({FunctionName:env.G2W_BUDGET_FUNCTION,InvocationType:"RequestResponse",Payload:Buffer.from(JSON.stringify({budgetUsd:budget,workspaceId:session.workspaceId,actorUserId:session.userId}))}));if(result.FunctionError)return NextResponse.redirect(new URL("/settings?budget=sync-failed",request.url),303);await dynamo().send(new UpdateCommand({TableName:env.G2W_WORKSPACES_TABLE,Key:{pk:`WORKSPACE#${session.workspaceId}`,sk:"PROFILE"},UpdateExpression:"SET budgetUsd=:budget,budgetUpdatedAt=:now",ExpressionAttributeValues:{":budget":budget,":now":new Date().toISOString()}}));return NextResponse.redirect(new URL("/settings?budget=updated",request.url),303);}
