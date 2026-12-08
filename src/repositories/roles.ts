import {DeleteCommand,PutCommand,QueryCommand} from "@aws-sdk/lib-dynamodb";
import {dynamo} from "@/aws/dynamo/client";
import {parseEnv} from "@/config/env";
import {defaultRoles,roleDefinitionInputSchema,roleIdSchema,type RoleDefinition} from "@/domain/roles";

const table=()=>{const name=parseEnv().G2W_WORKSPACES_TABLE;if(!name)throw new Error("Workspace roles are not configured");return name;};
export async function listRoles(workspaceId:string):Promise<RoleDefinition[]>{
  const result=await dynamo().send(new QueryCommand({TableName:table(),KeyConditionExpression:"pk=:pk AND begins_with(sk,:role)",ExpressionAttributeValues:{":pk":`WORKSPACE#${workspaceId}`,":role":"ROLE#"},ConsistentRead:true}));
  const saved=(result.Items??[]).map(item=>({roleId:String(item.roleId),name:String(item.name),description:String(item.description??""),permissions:item.permissions,builtIn:Boolean(item.builtIn)}) as RoleDefinition);
  return defaultRoles.map(preset=>saved.find(item=>item.roleId===preset.roleId)??preset).concat(saved.filter(item=>!defaultRoles.some(preset=>preset.roleId===item.roleId)));
}
export async function getRole(workspaceId:string,roleId:string){return (await listRoles(workspaceId)).find(role=>role.roleId===roleId);}
export async function saveRole(workspaceId:string,roleId:string,input:unknown){
  const id=roleIdSchema.parse(roleId),parsed=roleDefinitionInputSchema.parse(input),builtIn=defaultRoles.some(role=>role.roleId===id);
  const role:RoleDefinition={roleId:id,...parsed,builtIn};
  await dynamo().send(new PutCommand({TableName:table(),Item:{pk:`WORKSPACE#${workspaceId}`,sk:`ROLE#${id}`,...role,updatedAt:new Date().toISOString()}}));return role;
}
export async function deleteRole(workspaceId:string,roleId:string){if(defaultRoles.some(role=>role.roleId===roleId))throw new Error("Built-in roles cannot be deleted");await dynamo().send(new DeleteCommand({TableName:table(),Key:{pk:`WORKSPACE#${workspaceId}`,sk:`ROLE#${roleId}`}}));}
