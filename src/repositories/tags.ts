import { QueryCommand, TransactWriteCommand, type QueryCommandInput } from "@aws-sdk/lib-dynamodb";
import { dynamo } from "@/aws/dynamo/client";
import { parseEnv } from "@/config/env";
import { workspacePartition } from "./keys";

const normalize=(value:string)=>value.normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase("en-IN");
export function normalizeTags(values:string[]){const seen=new Map<string,string>();for(const raw of values){const clean=raw.normalize("NFKC").trim().replace(/\s+/g," ");if(clean&&!seen.has(normalize(clean)))seen.set(normalize(clean),clean);}return[...seen].sort(([a],[b])=>a.localeCompare(b)).map(([normalizedName,displayName])=>({displayName,normalizedName}));}
export function tagSummaryDelta(previous:string[],next:string[]){const a=new Set(previous.map(normalize)),b=new Set(next.map(normalize));return{added:[...b].filter(x=>!a.has(x)).sort(),removed:[...a].filter(x=>!b.has(x)).sort()};}
export async function listTags(workspaceId:string){
  const table=parseEnv().G2W_INVENTORY_TABLE;if(!table)throw new Error("Inventory is not configured");
  const prefix="LOOKUP#TAG#",tags=new Map<string,{displayName:string;members:Set<string>}>();let cursor:QueryCommandInput["ExclusiveStartKey"];
  do{
    const result=await dynamo().send(new QueryCommand({TableName:table,KeyConditionExpression:"pk=:pk AND begins_with(sk,:prefix)",ExpressionAttributeValues:{":pk":workspacePartition(workspaceId),":prefix":prefix},ConsistentRead:true,ExclusiveStartKey:cursor}));
    for(const item of result.Items??[]){
      if(item.archived)continue;
      const key=String(item.sk),normalizedName=key.slice(prefix.length,key.lastIndexOf("#"));
      if(!normalizedName||!item.itemId)continue;
      const displayName=normalizeTags(Array.isArray(item.tags)?item.tags.map(String):[]).find(tag=>tag.normalizedName===normalizedName)?.displayName||normalizedName;
      const group=tags.get(normalizedName)||{displayName,members:new Set<string>()};group.members.add(String(item.itemId));tags.set(normalizedName,group);
    }
    cursor=result.LastEvaluatedKey;
  }while(cursor);
  return [...tags].sort(([a],[b])=>a.localeCompare(b)).map(([normalizedName,{displayName,members}])=>({displayName,normalizedName,itemCount:members.size}));
}
export async function renameOrMergeTag(workspaceId:string,from:string,to:string){const table=parseEnv().G2W_INVENTORY_TABLE;if(!table)throw new Error("Inventory is not configured");const source=normalize(from),target=normalize(to);if(!source||!target||source===target)throw new Error("Invalid tag change");const result=await dynamo().send(new QueryCommand({TableName:table,KeyConditionExpression:"pk=:pk AND begins_with(sk,:prefix)",ExpressionAttributeValues:{":pk":workspacePartition(workspaceId),":prefix":`LOOKUP#TAG#${source}#`},Limit:20,ConsistentRead:true}));if(result.LastEvaluatedKey)throw new Error("Tag change requires background processing");const items=result.Items??[];const now=new Date().toISOString();const writes=items.flatMap(item=>[{Delete:{TableName:table,Key:{pk:item.pk,sk:item.sk}}},{Put:{TableName:table,Item:{...item,sk:`LOOKUP#TAG#${target}#${item.itemId}`,updatedAt:now}}}]);writes.push({Delete:{TableName:table,Key:{pk:workspacePartition(workspaceId),sk:`TAG#${source}`}}} as never);if(writes.length)await dynamo().send(new TransactWriteCommand({TransactItems:writes}));return{updated:items.length};}
