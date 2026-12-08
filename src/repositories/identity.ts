import { DeleteCommand, GetCommand, PutCommand, QueryCommand, TransactWriteCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { dynamo } from "@/aws/dynamo/client";
import { parseEnv } from "@/config/env";
import { fixedIdentity, newId, type Role } from "@/domain/security";
import { developmentPasswordMatches, hashPassword, newSessionToken, sessionDigest, sessionIsValid, verifyPassword } from "@/auth/auth";
import {assertTeamUserAccess,teamUserInputSchema,TeamUserError,type TeamUserInput} from "@/domain/team-users";
import {canAccess,type RolePermissions} from "@/domain/roles";

const normalizedUsername = (value:string) => value.normalize("NFKC").trim().toLowerCase();

function tables() {
  const env=parseEnv();
  if(!env.G2W_IDENTITIES_TABLE||!env.G2W_WORKSPACES_TABLE) throw new Error("Authentication is not configured");
  return {identities:env.G2W_IDENTITIES_TABLE,workspaces:env.G2W_WORKSPACES_TABLE};
}

export async function bootstrapOwner(password:string) {
  const {identities,workspaces}=tables(), userId=newId(), workspaceId=newId(), passwordHash=await hashPassword(password), now=new Date().toISOString();
  await dynamo().send(new TransactWriteCommand({TransactItems:[
    {Put:{TableName:identities,Item:{pk:"SYSTEM#BOOTSTRAP",sk:"OWNER",completedAt:now},ConditionExpression:"attribute_not_exists(pk)"}},
    {Put:{TableName:identities,Item:{pk:`USERNAME#${fixedIdentity.username}`,sk:"IDENTITY",userId,workspaceId},ConditionExpression:"attribute_not_exists(pk)"}},
    {Put:{TableName:identities,Item:{pk:`USER#${userId}`,sk:"PROFILE",userId,workspaceId,username:fixedIdentity.username,displayName:fixedIdentity.owner,role:"owner",passwordHash,disabled:false,sessionRevision:1,createdAt:now}}},
    {Put:{TableName:workspaces,Item:{pk:`WORKSPACE#${workspaceId}`,sk:"PROFILE",workspaceId,name:fixedIdentity.workspace,ownerUserId:userId,budgetUsd:20,costState:"normal",createdAt:now},ConditionExpression:"attribute_not_exists(pk)"}},
    {Put:{TableName:workspaces,Item:{pk:`WORKSPACE#${workspaceId}`,sk:`MEMBER#${userId}`,userId,role:"owner",displayName:fixedIdentity.owner,username:fixedIdentity.username}}}
  ]})); return {userId,workspaceId};
}

export async function authenticate(username:string,password:string) {
  const {identities}=tables(), normalized=normalizedUsername(username);
  const pointer=await dynamo().send(new GetCommand({TableName:identities,Key:{pk:`USERNAME#${normalized}`,sk:"IDENTITY"},ConsistentRead:true}));
  const userId=pointer.Item?.userId as string|undefined; if(!userId) return null;
  const profile=await dynamo().send(new GetCommand({TableName:identities,Key:{pk:`USER#${userId}`,sk:"PROFILE"},ConsistentRead:true}));
  const user=profile.Item,developmentOverride=developmentPasswordMatches({nodeEnv:process.env.NODE_ENV,configuredPassword:process.env.DEV_LOGIN_PASSWORD,username:normalized,password});
  if(!user||user.disabled||(!developmentOverride&&!await verifyPassword(String(user.passwordHash),password))) return null;
  return user as {userId:string;workspaceId:string;role:Role;sessionRevision:number;displayName:string};
}

export async function createSession(user:{userId:string;workspaceId:string;role:Role;sessionRevision:number}) {
  const {identities}=tables(), token=newSessionToken(), now=Date.now(), expiresAt=new Date(now+12*60*60*1000).toISOString();
  await dynamo().send(new PutCommand({TableName:identities,Item:{pk:`SESSION#${sessionDigest(token)}`,sk:"SESSION",userId:user.userId,workspaceId:user.workspaceId,role:user.role,sessionRevision:user.sessionRevision,createdAt:new Date(now).toISOString(),expiresAt,ttl:Math.floor((now+12*60*60*1000)/1000)}}));
  return {token,expiresAt};
}

export async function revokeSession(token:string){
  const {identities}=tables();
  await dynamo().send(new DeleteCommand({TableName:identities,Key:{pk:`SESSION#${sessionDigest(token)}`,sk:"SESSION"}}));
}

export async function loadSession(token:string) {
  const {identities}=tables(), digest=sessionDigest(token);
  const session=(await dynamo().send(new GetCommand({TableName:identities,Key:{pk:`SESSION#${digest}`,sk:"SESSION"},ConsistentRead:true}))).Item;
  if(!session) return null;
  const user=(await dynamo().send(new GetCommand({TableName:identities,Key:{pk:`USER#${session.userId}`,sk:"PROFILE"},ConsistentRead:true}))).Item;
  if(!user||!sessionIsValid({disabled:Boolean(user.disabled),expiresAt:String(session.expiresAt),sessionRevision:Number(session.sessionRevision),userRevision:Number(user.sessionRevision)})) return null;
  return {userId:String(user.userId),workspaceId:String(user.workspaceId),role:user.role as Role,displayName:String(user.displayName),sessionDigest:digest};
}

export async function recoverOwner(newPassword:string) {
  const {identities}=tables();
  const pointer=(await dynamo().send(new GetCommand({TableName:identities,Key:{pk:`USERNAME#${fixedIdentity.username}`,sk:"IDENTITY"},ConsistentRead:true}))).Item;
  if(!pointer?.userId) throw new Error("Recovery unavailable");
  const passwordHash=await hashPassword(newPassword);
  await dynamo().send(new UpdateCommand({TableName:identities,Key:{pk:`USER#${pointer.userId}`,sk:"PROFILE"},UpdateExpression:"SET passwordHash=:hash, sessionRevision=sessionRevision+:one, passwordChangedAt=:now",ConditionExpression:"#role=:owner",ExpressionAttributeNames:{"#role":"role"},ExpressionAttributeValues:{":hash":passwordHash,":one":1,":now":new Date().toISOString(),":owner":"owner"}}));
}

export async function verifyCurrentPassword(userId:string,password:string) {
  const {identities}=tables();
  const user=(await dynamo().send(new GetCommand({TableName:identities,Key:{pk:`USER#${userId}`,sk:"PROFILE"},ConsistentRead:true,ProjectionExpression:"passwordHash, disabled"}))).Item;
  return Boolean(user&&!user.disabled&&await verifyPassword(String(user.passwordHash),password));
}

export async function createTeamUser(actor:{workspaceId:string;role:Role;permissions?:RolePermissions},input:{username:string;displayName:string;role:string;password:string}) {
  if(!canAccess(actor,"team","create")||input.role==="owner"||normalizedUsername(input.username)===fixedIdentity.username)throw new TeamUserError("Forbidden",403);
  const {getRole}=await import("@/repositories/roles");if(!await getRole(actor.workspaceId,input.role))throw new TeamUserError("Choose an existing role",400);
  const {identities,workspaces}=tables(),username=normalizedUsername(input.username);if(!/^[a-z0-9._-]{3,40}$/.test(username))throw new Error("Invalid username");const userId=newId(),passwordHash=await hashPassword(input.password),now=new Date().toISOString();await dynamo().send(new TransactWriteCommand({TransactItems:[{Put:{TableName:identities,Item:{pk:`USERNAME#${username}`,sk:"IDENTITY",userId,workspaceId:actor.workspaceId},ConditionExpression:"attribute_not_exists(pk)"}},{Put:{TableName:identities,Item:{pk:`USER#${userId}`,sk:"PROFILE",userId,workspaceId:actor.workspaceId,username,displayName:input.displayName,role:input.role,passwordHash,disabled:false,sessionRevision:1,createdAt:now}}},{Put:{TableName:workspaces,Item:{pk:`WORKSPACE#${actor.workspaceId}`,sk:`MEMBER#${userId}`,userId,role:input.role,displayName:input.displayName,username},ConditionExpression:"attribute_not_exists(pk)"}}]}));return{userId,username,displayName:input.displayName,role:input.role};
}

export async function listTeam(workspaceId:string){const{workspaces}=tables();const result=await dynamo().send(new QueryCommand({TableName:workspaces,KeyConditionExpression:"pk=:pk AND begins_with(sk,:member)",ExpressionAttributeValues:{":pk":`WORKSPACE#${workspaceId}`,":member":"MEMBER#"},ProjectionExpression:"userId, username, displayName, #role, disabled",ExpressionAttributeNames:{"#role":"role"},ConsistentRead:true}));return result.Items??[];}

type TeamActor={workspaceId:string;userId:string;role:Role;permissions?:RolePermissions};
async function managedUser(actor:TeamActor,userId:string){
  if(!canAccess(actor,"team","update")&&!canAccess(actor,"team","delete"))throw new TeamUserError("Forbidden",403);
  const {identities,workspaces}=tables();
  const [profile,workspace]=await Promise.all([
    dynamo().send(new GetCommand({TableName:identities,Key:{pk:`USER#${userId}`,sk:"PROFILE"},ConsistentRead:true})),
    dynamo().send(new GetCommand({TableName:workspaces,Key:{pk:`WORKSPACE#${actor.workspaceId}`,sk:"PROFILE"},ConsistentRead:true})),
  ]);
  if(!profile.Item||!workspace.Item?.ownerUserId)throw new TeamUserError("User not found",404);
  const user=profile.Item;
  assertTeamUserAccess(actor,{workspaceId:String(user.workspaceId),userId:String(user.userId),role:user.role as Role,username:String(user.username),deletedAt:user.deletedAt},String(workspace.Item.ownerUserId));
  return{identities,workspaces,user};
}
const ownerGuard=(table:string,workspaceId:string,targetId:string)=>({ConditionCheck:{TableName:table,Key:{pk:`WORKSPACE#${workspaceId}`,sk:"PROFILE"},ConditionExpression:"attribute_exists(pk) AND ownerUserId <> :target",ExpressionAttributeValues:{":target":targetId}}});
export async function updateTeamUser(actor:TeamActor,userId:string,input:TeamUserInput){
  const parsed=teamUserInputSchema.parse(input),{identities,workspaces,user}=await managedUser(actor,userId),username=normalizedUsername(parsed.username);
  const {getRole}=await import("@/repositories/roles");if(!await getRole(actor.workspaceId,parsed.role))throw new TeamUserError("Choose an existing role",400);
  if(username===fixedIdentity.username)throw new TeamUserError("The owner username is reserved",403);
  const now=new Date().toISOString(),passwordHash=parsed.password?await hashPassword(parsed.password):undefined,revision=Number(user.sessionRevision);
  const profile={...user,username,displayName:parsed.displayName,role:parsed.role,sessionRevision:revision+1,updatedAt:now,...(passwordHash?{passwordHash,passwordChangedAt:now}:{})};
  const pointerWrites=username!==user.username?[
    {Put:{TableName:identities,Item:{pk:`USERNAME#${username}`,sk:"IDENTITY",userId,workspaceId:actor.workspaceId},ConditionExpression:"attribute_not_exists(pk)"}},
    {Delete:{TableName:identities,Key:{pk:`USERNAME#${user.username}`,sk:"IDENTITY"},ConditionExpression:"userId=:target AND workspaceId=:workspace",ExpressionAttributeValues:{":target":userId,":workspace":actor.workspaceId}}},
  ]:[];
  await dynamo().send(new TransactWriteCommand({TransactItems:[
    ownerGuard(workspaces,actor.workspaceId,userId),
    {Put:{TableName:identities,Item:profile,ConditionExpression:"workspaceId=:workspace AND #role<>:owner AND sessionRevision=:revision AND attribute_not_exists(deletedAt)",ExpressionAttributeNames:{"#role":"role"},ExpressionAttributeValues:{":workspace":actor.workspaceId,":owner":"owner",":revision":revision}}},
    {Update:{TableName:workspaces,Key:{pk:`WORKSPACE#${actor.workspaceId}`,sk:`MEMBER#${userId}`},UpdateExpression:"SET #username=:username, displayName=:name, #role=:role",ConditionExpression:"attribute_exists(pk) AND #role<>:owner",ExpressionAttributeNames:{"#role":"role","#username":"username"},ExpressionAttributeValues:{":username":username,":name":parsed.displayName,":role":parsed.role,":owner":"owner"}}},
    ...pointerWrites,
  ]}));
  return{userId,username,displayName:parsed.displayName,role:parsed.role};
}
export async function deleteTeamUser(actor:TeamActor,userId:string){
  const {identities,workspaces,user}=await managedUser(actor,userId),now=new Date().toISOString();
  await dynamo().send(new TransactWriteCommand({TransactItems:[
    ownerGuard(workspaces,actor.workspaceId,userId),
    {Update:{TableName:identities,Key:{pk:`USER#${userId}`,sk:"PROFILE"},UpdateExpression:"SET disabled=:disabled, deletedAt=:now, sessionRevision=sessionRevision+:one",ConditionExpression:"workspaceId=:workspace AND #role<>:owner AND sessionRevision=:revision AND attribute_not_exists(deletedAt)",ExpressionAttributeNames:{"#role":"role"},ExpressionAttributeValues:{":disabled":true,":now":now,":one":1,":workspace":actor.workspaceId,":owner":"owner",":revision":Number(user.sessionRevision)}}},
    {Delete:{TableName:workspaces,Key:{pk:`WORKSPACE#${actor.workspaceId}`,sk:`MEMBER#${userId}`},ConditionExpression:"attribute_exists(pk) AND #role<>:owner",ExpressionAttributeNames:{"#role":"role"},ExpressionAttributeValues:{":owner":"owner"}}},
    {Delete:{TableName:identities,Key:{pk:`USERNAME#${user.username}`,sk:"IDENTITY"},ConditionExpression:"userId=:target AND workspaceId=:workspace",ExpressionAttributeValues:{":target":userId,":workspace":actor.workspaceId}}},
  ]}));
}
