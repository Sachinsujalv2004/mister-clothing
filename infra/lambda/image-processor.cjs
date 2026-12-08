const { S3Client, GetObjectCommand, CopyObjectCommand, DeleteObjectCommand } = require("@aws-sdk/client-s3");
const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, TransactWriteCommand } = require("@aws-sdk/lib-dynamodb");
const s3 = new S3Client({});
const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);

async function bytes(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
}

function validMagic(type, value) {
  return type === "image/jpeg" && value[0] === 0xff && value[1] === 0xd8 && value[2] === 0xff ||
    type === "image/png" && value.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
    type === "image/webp" && value.subarray(0, 4).toString() === "RIFF" && value.subarray(8, 12).toString() === "WEBP";
}

exports.handler = async event => {
  for (const record of event.Records || []) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, " "));
    const parts = key.split("/");
    if (parts.length !== 8 || parts[0] !== "quarantine") continue;
    const workspaceId = parts[2], itemId = parts[4], imageId = parts[6];
    const source = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key, Range: "bytes=0-63" }));
    const header = await bytes(source.Body), type = source.ContentType || "";
    if (!allowed.has(type) || record.s3.object.size > 8_388_608 || !validMagic(type, header)) {
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      throw new Error("Rejected image content");
    }
    const version = record.s3.object.eTag?.replaceAll('"', "") || Date.now().toString();
    const base = `workspaces/${workspaceId}/items/${itemId}/images/${imageId}/${version}`;
    const extension = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
    const original = `${base}/original.${extension}`, display = `${base}/display.${extension}`;
    for (const destination of [original, display]) await s3.send(new CopyObjectCommand({ Bucket: bucket, Key: destination, CopySource: encodeURIComponent(`${bucket}/${key}`), MetadataDirective: "REPLACE", ContentType: type, CacheControl: "private,max-age=31536000,immutable", Metadata: { workspaceid: workspaceId, itemid: itemId, imageid: imageId } }));
    const now = new Date().toISOString();
    await ddb.send(new TransactWriteCommand({ TransactItems: [
      { Put: { TableName: process.env.INVENTORY_TABLE, Item: { pk: `WORKSPACE#${workspaceId}#ITEM#${itemId}`, sk: `IMAGE#${now}#${imageId}`, entity: "image", workspaceId, itemId, imageId, originalKey: original, displayKey: display, contentType: type, bytes: record.s3.object.size, status: "ready", createdAt: now }, ConditionExpression: "attribute_not_exists(pk) AND attribute_not_exists(sk)" } },
      { Update: { TableName: process.env.WORKSPACES_TABLE, Key: { pk: `WORKSPACE#${workspaceId}`, sk: "PROFILE" }, UpdateExpression: "SET imageBytes=if_not_exists(imageBytes,:zero)+:bytes, reservedImageBytes=if_not_exists(reservedImageBytes,:bytes)-:bytes, reservedImageCount=if_not_exists(reservedImageCount,:one)-:one", ExpressionAttributeValues: { ":zero": 0, ":bytes": record.s3.object.size, ":one": 1 } } }
    ] }));
    await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }
  return { accepted: true };
};
