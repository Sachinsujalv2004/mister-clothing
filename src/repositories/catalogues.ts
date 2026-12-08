import {
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { dynamo } from "@/aws/dynamo/client";
import { parseEnv } from "@/config/env";
import { newId } from "@/domain/security";
import type { CatalogueInput } from "@/domain/catalogues";
import { workspacePartition, cataloguePartition } from "./keys";
import { getStock } from "./inventory";
const table = () => {
  const name = parseEnv().G2W_CATALOGUES_TABLE;
  if (!name) throw new Error("Catalogues are not configured");
  return name;
};
const prefix = (revision: number) =>
  `ENTRY#${String(revision).padStart(6, "0")}#`;
async function validateEntries(workspaceId:string,input:CatalogueInput){const records=await Promise.all(input.entries.map(entry=>getStock(workspaceId,entry.itemId)));records.forEach((rows,index)=>{const entry=input.entries[index],profile=rows.find(row=>row.entity==="item"&&!row.archived);if(!profile)throw new Error("Catalogue contains unavailable stock");const owned=new Set(rows.filter(row=>row.entity==="image"&&row.status==="ready").map(row=>String(row.imageId)));if(entry.imageIds.some(id=>!owned.has(id)))throw new Error("Catalogue contains an unavailable image");});}
export async function createCatalogue(
  workspaceId: string,
  creatorUserId: string,
  input: CatalogueInput,
) {
  await validateEntries(workspaceId,input);
  const id = newId(),
    now = new Date().toISOString(),
    header = {
      pk: workspacePartition(workspaceId),
      sk: `CATALOGUE#${id}`,
      entity: "catalogue",
      catalogueId: id,
      title: input.title,
      introduction: input.introduction,
      itemCount: input.entries.length,
      revision: 1,
      archived: false,
      creatorUserId,
      createdAt: now,
      updatedAt: now,
    };
  await dynamo().send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Put: {
            TableName: table(),
            Item: header,
            ConditionExpression:
              "attribute_not_exists(pk) AND attribute_not_exists(sk)",
          },
        },
        ...input.entries.map((entry, index) => ({
          Put: {
            TableName: table(),
            Item: {
              pk: cataloguePartition(workspaceId, id),
              sk: `${prefix(1)}${String(index).padStart(3, "0")}`,
              entryId: newId(),
              order: index,
              ...entry,
              revision: 1,
            },
          },
        })),
      ],
    }),
  );
  return header;
}
export async function listCatalogues(workspaceId: string) {
  const result = await dynamo().send(
    new QueryCommand({
      TableName: table(),
      KeyConditionExpression: "pk=:pk AND begins_with(sk,:prefix)",
      ExpressionAttributeValues: {
        ":pk": workspacePartition(workspaceId),
        ":prefix": "CATALOGUE#",
      },
      ConsistentRead: true,
    }),
  );
  return (result.Items ?? []).filter((x) => !x.archived);
}
export async function getCatalogue(workspaceId: string, id: string) {
  const header = (
    await dynamo().send(
      new GetCommand({
        TableName: table(),
        Key: { pk: workspacePartition(workspaceId), sk: `CATALOGUE#${id}` },
        ConsistentRead: true,
      }),
    )
  ).Item;
  if (!header) return null;
  const result = await dynamo().send(
    new QueryCommand({
      TableName: table(),
      KeyConditionExpression: "pk=:pk AND begins_with(sk,:prefix)",
      ExpressionAttributeValues: {
        ":pk": cataloguePartition(workspaceId, id),
        ":prefix": prefix(Number(header.revision)),
      },
      ConsistentRead: true,
    }),
  );
  return { ...header, entries: result.Items ?? [] };
}
export async function updateCatalogue(
  workspaceId: string,
  id: string,
  input: CatalogueInput,
  expectedRevision: number,
) {
  await validateEntries(workspaceId,input);
  const revision = expectedRevision + 1,
    now = new Date().toISOString();
  await dynamo().send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Update: {
            TableName: table(),
            Key: { pk: workspacePartition(workspaceId), sk: `CATALOGUE#${id}` },
            UpdateExpression:
              "SET title=:title,introduction=:intro,itemCount=:count,revision=:next,updatedAt=:now",
            ConditionExpression: "revision=:expected AND archived=:false",
            ExpressionAttributeValues: {
              ":title": input.title,
              ":intro": input.introduction,
              ":count": input.entries.length,
              ":next": revision,
              ":now": now,
              ":expected": expectedRevision,
              ":false": false,
            },
          },
        },
        ...input.entries.map((entry, index) => ({
          Put: {
            TableName: table(),
            Item: {
              pk: cataloguePartition(workspaceId, id),
              sk: `${prefix(revision)}${String(index).padStart(3, "0")}`,
              entryId: newId(),
              order: index,
              ...entry,
              revision,
            },
          },
        })),
      ],
    }),
  );
  return getCatalogue(workspaceId, id);
}
export async function archiveCatalogue(
  workspaceId: string,
  id: string,
  expectedRevision: number,
) {
  await dynamo().send(
    new UpdateCommand({
      TableName: table(),
      Key: { pk: workspacePartition(workspaceId), sk: `CATALOGUE#${id}` },
      UpdateExpression: "SET archived=:true,revision=:next,updatedAt=:now",
      ConditionExpression: "revision=:expected",
      ExpressionAttributeValues: {
        ":true": true,
        ":next": expectedRevision + 1,
        ":expected": expectedRevision,
        ":now": new Date().toISOString(),
      },
    }),
  );
}
export const deleteCatalogue = archiveCatalogue;
