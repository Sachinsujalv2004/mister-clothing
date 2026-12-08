import { GetCommand, QueryCommand, TransactWriteCommand, UpdateCommand, type QueryCommandInput, type QueryCommandOutput, type TransactWriteCommandInput } from "@aws-sdk/lib-dynamodb";
import { dynamo } from "@/aws/dynamo/client";
import { parseEnv } from "@/config/env";
import { deletePrivateImages } from "@/aws/s3/uploads";
import { newId } from "@/domain/security";
import type { StockInput } from "@/domain/stock";
import { decodeCursor, encodeCursor, inventoryKeys, itemPartition, workspacePartition } from "./keys";
import { normalizeTags } from "./tags";

type CardSource={id:string;sku:string;name:string;brand:string;category:string;fabric:string;description:string;moq:number;price:number;quantity:number;tags:string[];version:number;updatedAt:string;archived?:boolean;coverImageId?:string;coverImageKey?:string;colour?:string;sizes?:string;variantSummary?:{colour:string;size:string;quantity:number}[]};
export function cardProjection(item:CardSource){return{itemId:item.id,sku:item.sku,name:item.name,brand:item.brand,category:item.category,fabric:item.fabric,description:item.description,moq:item.moq,price:item.price,quantity:item.quantity,tags:item.tags,version:item.version,updatedAt:item.updatedAt,archived:Boolean(item.archived),coverImageId:item.coverImageId,coverImageKey:item.coverImageKey,...(item.colour?{colour:item.colour}:{}),...(item.sizes?{sizes:item.sizes}:{}),...(item.variantSummary?{variantSummary:item.variantSummary}:{})};}
const reverseTime=(value:string)=>String(9_999_999_999_999-new Date(value).getTime()).padStart(13,"0");

export async function createStock(workspaceId:string, input:StockInput) {
  const table=parseEnv().G2W_INVENTORY_TABLE; if(!table) throw new Error("Inventory is not configured");
  const id=newId(), now=new Date().toISOString();
  const variants=input.variants.map(v=>({ ...v, id:v.id || newId() }));
  const quantity=variants.length ? variants.reduce((sum,v)=>sum+v.quantity,0) : input.styleQuantity;
  const tags=normalizeTags(input.tags).map(tag=>tag.displayName),item={ pk:itemPartition(workspaceId,id), sk:"PROFILE", entity:"item", workspaceId, id, ...input,tags, variants:undefined, variantSummary:variants.map(({colour,size,quantity})=>({colour,size,quantity})), quantity, version:1, archived:false,createdAt:now, updatedAt:now };
  const card=cardProjection(item),lookups=inventoryKeys({workspaceId,itemId:id,...input,tags}).map(key=>({Put:{TableName:table,Item:{...key,entity:"lookup",...card},ConditionExpression:"attribute_not_exists(pk) AND attribute_not_exists(sk)"}}));
  const updatedLookup={Put:{TableName:table,Item:{pk:workspacePartition(workspaceId),sk:`LOOKUP#UPDATED#${reverseTime(now)}#${id}`,entity:"lookup",...card},ConditionExpression:"attribute_not_exists(pk) AND attribute_not_exists(sk)"}};
  const tagSummaries=normalizeTags(tags).map(tag=>({Update:{TableName:table,Key:{pk:workspacePartition(workspaceId),sk:`TAG#${tag.normalizedName}`},UpdateExpression:"SET displayName=if_not_exists(displayName,:display), normalizedName=:normalized, updatedAt=:now ADD itemCount :one",ExpressionAttributeValues:{":display":tag.displayName,":normalized":tag.normalizedName,":now":now,":one":1}}}));
  const transaction=[{Put:{TableName:table,Item:item,ConditionExpression:"attribute_not_exists(pk)"}},...variants.map(v=>({Put:{TableName:table,Item:{pk:itemPartition(workspaceId,id),sk:`VARIANT#${v.id}`,entity:"variant",workspaceId,itemId:id,...v}}})),updatedLookup,...lookups,...tagSummaries];
  if(transaction.length>100) throw new Error("Stock item exceeds transaction limit");
  await dynamo().send(new TransactWriteCommand({TransactItems:transaction})); return {...item,variants};
}

export async function getStock(workspaceId:string,itemId:string) {
  const table=parseEnv().G2W_INVENTORY_TABLE; if(!table) throw new Error("Inventory is not configured");
  const items:NonNullable<QueryCommandOutput["Items"]>=[];let cursor:QueryCommandInput["ExclusiveStartKey"];
  do{const result=await dynamo().send(new QueryCommand({TableName:table,KeyConditionExpression:"pk = :pk",ExpressionAttributeValues:{":pk":itemPartition(workspaceId,itemId)},ConsistentRead:true,ExclusiveStartKey:cursor}));items.push(...(result.Items??[]));cursor=result.LastEvaluatedKey;}while(cursor);
  return items;
}

export async function reorderStockImages(workspaceId:string,itemId:string,imageIds:string[]){
  const table=parseEnv().G2W_INVENTORY_TABLE;if(!table)throw new Error("Inventory is not configured");
  const rows=await getStock(workspaceId,itemId),images=rows.filter(row=>row.entity==="image"&&row.status==="ready");
  if(imageIds.length!==images.length||new Set(imageIds).size!==imageIds.length||images.some(row=>!imageIds.includes(String(row.imageId))))throw new Error("Photo list changed. Refresh and try again.");
  const byId=new Map(images.map(row=>[String(row.imageId),row]));
  for(let offset=0;offset<imageIds.length;offset+=25)await Promise.all(imageIds.slice(offset,offset+25).map((imageId,index)=>{const row=byId.get(imageId)!;return dynamo().send(new UpdateCommand({TableName:table,Key:{pk:row.pk,sk:row.sk},UpdateExpression:"SET sortOrder=:order",ConditionExpression:"attribute_exists(pk) AND attribute_exists(sk)",ExpressionAttributeValues:{":order":offset+index}}));}));
}

export async function deleteStockImage(workspaceId: string, itemId: string, imageId: string) {
  const { G2W_INVENTORY_TABLE: inventoryTable, G2W_WORKSPACES_TABLE: workspaceTable } = parseEnv();
  if (!inventoryTable || !workspaceTable) throw new Error("Photo deletion is not configured");

  const rows = await getStock(workspaceId, itemId);
  const profile = rows.find(row => row.entity === "item");
  if (!profile || profile.archived) return false;
  const images = rows.filter(row => row.entity === "image" && row.imageId === imageId && row.status === "ready");
  if (images.length === 0) return true;

  const keys = [...new Set(images.flatMap(row => [row.originalKey, row.displayKey, row.thumbnailKey])
    .filter((key): key is string => typeof key === "string" && key.length > 0))];
  const prefix = `workspaces/${workspaceId}/items/${itemId}/images/${imageId}/`;
  if (keys.length === 0 || keys.some(key => !key.startsWith(prefix))) {
    throw new Error("Photo storage keys are invalid");
  }

  const bytes = images.reduce((total, row) => {
    const size = Number(row.bytes);
    return total + (Number.isSafeInteger(size) && size > 0 ? size : 0);
  }, 0);
  const transaction: NonNullable<TransactWriteCommandInput["TransactItems"]> =
    images.map(row => ({
      Delete: {
        TableName: inventoryTable,
        Key: { pk: row.pk, sk: row.sk },
        ConditionExpression: "imageId = :imageId",
        ExpressionAttributeValues: { ":imageId": imageId },
      },
    }));
  if (bytes > 0) {
    transaction.push({
      Update: {
        TableName: workspaceTable,
        Key: { pk: workspacePartition(workspaceId), sk: "PROFILE" },
        UpdateExpression: "SET imageBytes = if_not_exists(imageBytes, :bytes) - :bytes",
        ConditionExpression: "attribute_exists(pk) AND (attribute_not_exists(imageBytes) OR imageBytes >= :bytes)",
        ExpressionAttributeValues: { ":bytes": bytes },
      },
    });
  }

  // Keep the metadata until S3 succeeds so a retry can find every object key.
  await deletePrivateImages(keys);
  await dynamo().send(new TransactWriteCommand({ TransactItems: transaction }));
  return true;
}

export async function listStock(workspaceId:string,limit?:number) {
  if(limit!==undefined)return (await listStockPage({workspaceId,limit})).items;
  const items:Awaited<ReturnType<typeof listStockPage>>["items"]=[];let cursor:string|undefined;
  do{const page=await listStockPage({workspaceId,limit:100,cursor});items.push(...page.items);cursor=page.nextCursor;}while(cursor);
  return items;
}

export async function listStockByTag(workspaceId:string,tag:string){
  const table=parseEnv().G2W_INVENTORY_TABLE;if(!table)throw new Error("Inventory is not configured");
  const normalized=normalizeTags([tag])[0]?.normalizedName;if(!normalized)return [];
  const items:NonNullable<QueryCommandOutput["Items"]>=[];let cursor:QueryCommandInput["ExclusiveStartKey"];
  do{const result=await dynamo().send(new QueryCommand({TableName:table,KeyConditionExpression:"pk = :pk AND begins_with(sk, :prefix)",ExpressionAttributeValues:{":pk":workspacePartition(workspaceId),":prefix":`LOOKUP#TAG#${normalized}#`},ConsistentRead:true,ExclusiveStartKey:cursor}));items.push(...(result.Items??[]).filter(item=>!item.archived));cursor=result.LastEvaluatedKey;}while(cursor);
  return items;
}

export async function listStockPage(input:{workspaceId:string;limit?:number;cursor?:string}) {
  const table=parseEnv().G2W_INVENTORY_TABLE; if(!table) throw new Error("Inventory is not configured");
  const safe=Math.min(Math.max(input.limit??24,1),100),exclusive=input.cursor?decodeCursor(input.cursor,input.workspaceId):undefined;
  const result=await dynamo().send(new QueryCommand({TableName:table,KeyConditionExpression:"pk = :pk AND begins_with(sk, :prefix)",ExpressionAttributeValues:{":pk":workspacePartition(input.workspaceId),":prefix":"LOOKUP#UPDATED#"},Limit:safe,ScanIndexForward:true,ExclusiveStartKey:exclusive}));
  return{items:(result.Items??[]).filter(item=>!item.archived),nextCursor:result.LastEvaluatedKey?encodeCursor(result.LastEvaluatedKey as {pk:string;sk:string}):undefined};
}

export async function skuExists(workspaceId:string,normalizedSku:string) {
  const table=parseEnv().G2W_INVENTORY_TABLE; if(!table) throw new Error("Inventory is not configured");
  const result=await dynamo().send(new GetCommand({TableName:table,Key:{pk:workspacePartition(workspaceId),sk:`SKU#${normalizedSku}`},ConsistentRead:true,ProjectionExpression:"pk"})); return Boolean(result.Item);
}

export async function updateStock(workspaceId:string,itemId:string,input:StockInput,expectedVersion:number){
  const table=parseEnv().G2W_INVENTORY_TABLE;if(!table)throw new Error("Inventory is not configured");const rows=await getStock(workspaceId,itemId),previous=rows.find(row=>row.sk==="PROFILE");if(!previous||previous.archived)throw new Error("Stock not found");
  if(!Number.isSafeInteger(expectedVersion)||expectedVersion<1)throw new Error("Invalid stock version");
  const now=new Date(Math.max(Date.now(),new Date(String(previous.updatedAt)).getTime()+1)).toISOString(),tags=normalizeTags(input.tags).map(tag=>tag.displayName),quantity=input.variants.length?input.variants.reduce((sum,v)=>sum+v.quantity,0):input.styleQuantity,version=expectedVersion+1;
  const variants=input.variants,item={...previous,id:itemId,...input,tags,variants:undefined,variantSummary:variants.map(({colour,size,quantity})=>({colour,size,quantity})),quantity,version,updatedAt:now},card=cardProjection(item as CardSource);
  const oldKeys=inventoryKeys({workspaceId,itemId,sku:String(previous.sku),name:String(previous.name),brand:String(previous.brand),category:String(previous.category),tags:(previous.tags as string[])??[]}),nextKeys=inventoryKeys({workspaceId,itemId,...input,tags}),nextKeySet=new Set(nextKeys.map(key=>key.sk));
  const deletes=oldKeys.filter(key=>!nextKeySet.has(key.sk)).map(Key=>({Delete:{TableName:table,Key}}));
  const puts=nextKeys.map(key=>({Put:{TableName:table,Item:{...key,entity:"lookup",...card},...(key.sk.startsWith("SKU#")?{ConditionExpression:"attribute_not_exists(pk) OR itemId=:itemId",ExpressionAttributeValues:{":itemId":itemId}}:{})}}));
  const variantIds=new Set(variants.map(v=>v.id)),variantDeletes=rows.filter(row=>row.entity==="variant"&&!variantIds.has(String(row.id))).map(row=>({Delete:{TableName:table,Key:{pk:row.pk,sk:row.sk}}})),variantPuts=variants.map(v=>({Put:{TableName:table,Item:{pk:itemPartition(workspaceId,itemId),sk:`VARIANT#${v.id}`,entity:"variant",workspaceId,itemId,...v}}}));
  const transaction=[{Put:{TableName:table,Item:item,ConditionExpression:"#version=:expected",ExpressionAttributeNames:{"#version":"version"},ExpressionAttributeValues:{":expected":expectedVersion}}},{Delete:{TableName:table,Key:{pk:workspacePartition(workspaceId),sk:`LOOKUP#UPDATED#${reverseTime(String(previous.updatedAt))}#${itemId}`}}},{Put:{TableName:table,Item:{pk:workspacePartition(workspaceId),sk:`LOOKUP#UPDATED#${reverseTime(now)}#${itemId}`,entity:"lookup",...card}}},...deletes,...puts,...variantDeletes,...variantPuts];
  if(transaction.length>100)throw new Error("Stock update exceeds transaction limit");await dynamo().send(new TransactWriteCommand({TransactItems:transaction}));return {...item,variants};
}

export async function archiveStock(workspaceId:string,itemId:string,expectedVersion:number){const table=parseEnv().G2W_INVENTORY_TABLE;if(!table)throw new Error("Inventory is not configured");const rows=await getStock(workspaceId,itemId),item=rows.find(row=>row.sk==="PROFILE");if(!item)throw new Error("Stock not found");const now=new Date().toISOString(),archived={...item,archived:true,version:expectedVersion+1,updatedAt:now};const deletes=inventoryKeys({workspaceId,itemId,sku:String(item.sku),name:String(item.name),brand:String(item.brand),category:String(item.category),tags:(item.tags as string[])??[]}).map(Key=>({Delete:{TableName:table,Key}}));await dynamo().send(new TransactWriteCommand({TransactItems:[{Put:{TableName:table,Item:archived,ConditionExpression:"#version=:expected",ExpressionAttributeNames:{"#version":"version"},ExpressionAttributeValues:{":expected":expectedVersion}}},{Delete:{TableName:table,Key:{pk:workspacePartition(workspaceId),sk:`LOOKUP#UPDATED#${reverseTime(String(item.updatedAt))}#${itemId}`}}},...deletes]}));return archived;}
