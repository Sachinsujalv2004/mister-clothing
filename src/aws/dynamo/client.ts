import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { parseEnv } from "@/config/env";

let cached: DynamoDBDocumentClient | undefined;
export function dynamo() {
  if (!cached) cached = DynamoDBDocumentClient.from(new DynamoDBClient({ region:parseEnv().AWS_REGION }), { marshallOptions:{ removeUndefinedValues:true } });
  return cached;
}
