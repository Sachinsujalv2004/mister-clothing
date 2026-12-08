import { GetCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { dynamo } from "@/aws/dynamo/client";
import { parseEnv } from "@/config/env";

type StorageSnapshot = { imageBytes?: number; reservedImageBytes?: number };
export function uploadReservationUpdate(bytes: number, snapshot: StorageSnapshot = {}) {
  const maxBytes = 5 * 1024 * 1024 * 1024;
  const stored = snapshot.imageBytes ?? 0, reserved = snapshot.reservedImageBytes ?? 0;
  if (!Number.isSafeInteger(bytes) || bytes < 1 || bytes > 8 * 1024 * 1024) throw new Error("Invalid image size");
  if (![stored, reserved].every(value => Number.isSafeInteger(value) && value >= 0)) throw new Error("Workspace storage accounting is invalid");
  if (stored + reserved + bytes > maxBytes) throw new Error("Workspace image storage limit reached");
  // Arithmetic is valid in SET, but not in a DynamoDB condition. Guard the
  // snapshot so concurrent reservations/processing cannot invalidate the quota check.
  const values: Record<string, number> = { ":zero": 0, ":bytes": bytes, ":one": 1 };
  const conditions = ["attribute_exists(pk)"];
  if (snapshot.imageBytes === undefined) conditions.push("attribute_not_exists(imageBytes)");
  else { conditions.push("imageBytes = :expectedImageBytes"); values[":expectedImageBytes"] = stored; }
  if (snapshot.reservedImageBytes === undefined) conditions.push("attribute_not_exists(reservedImageBytes)");
  else { conditions.push("reservedImageBytes = :expectedReservedBytes"); values[":expectedReservedBytes"] = reserved; }
  return {
    UpdateExpression: "SET reservedImageBytes=if_not_exists(reservedImageBytes,:zero)+:bytes, reservedImageCount=if_not_exists(reservedImageCount,:zero)+:one",
    ConditionExpression: conditions.join(" AND "), ExpressionAttributeValues: values,
  };
}
export async function reserveUpload(workspaceId: string, bytes: number) {
  const table = parseEnv().G2W_WORKSPACES_TABLE;
  if (!table) throw new Error("Workspace is not configured");
  const Key = { pk: `WORKSPACE#${workspaceId}`, sk: "PROFILE" };
  for (let attempt = 0; attempt < 4; attempt++) {
    const { Item } = await dynamo().send(new GetCommand({ TableName: table, Key, ConsistentRead: true }));
    if (!Item) throw new Error("Workspace not found");
    const update = uploadReservationUpdate(bytes, Item as StorageSnapshot);
    try {
      await dynamo().send(new UpdateCommand({ TableName: table, Key, ...update }));
      return;
    } catch (error) {
      if (!(error instanceof Error) || error.name !== "ConditionalCheckFailedException") throw error;
    }
  }
  throw new Error("Other photos are uploading. Please retry in a moment.");
}
