import { S3Client, GetObjectCommand, DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { createPresignedPost } from "@aws-sdk/s3-presigned-post";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { parseEnv } from "@/config/env";

const MAX_FILE=8*1024*1024, MAX_WORKSPACE=5*1024*1024*1024;
const allowed=new Set(["image/jpeg","image/png","image/webp"]);
export function validateUpload(input:{contentType:string;bytes:number;imageCount:number;reservedBytes:number;workspaceBytes:number}) {
  if(!allowed.has(input.contentType)) return {ok:false,error:"Only JPEG, PNG and WebP images are accepted"} as const;
  if(!Number.isSafeInteger(input.bytes)||input.bytes<1||input.bytes>MAX_FILE) return {ok:false,error:"Image must be no larger than 8 MB"} as const;
  if(input.workspaceBytes+input.reservedBytes+input.bytes>MAX_WORKSPACE) return {ok:false,error:"Workspace image storage limit reached"} as const;
  return {ok:true} as const;
}
export const quarantineKey=(workspaceId:string,itemId:string,imageId:string)=>`quarantine/workspaces/${workspaceId}/items/${itemId}/images/${imageId}/source`;
export const finalImageKeys=(workspaceId:string,itemId:string,imageId:string,version:string)=>({original:`workspaces/${workspaceId}/items/${itemId}/images/${imageId}/${version}/original`,display:`workspaces/${workspaceId}/items/${itemId}/images/${imageId}/${version}/display.webp`,thumbnail:`workspaces/${workspaceId}/items/${itemId}/images/${imageId}/${version}/thumbnail.webp`});

let client:S3Client|undefined;
function s3(){return client??=new S3Client({region:parseEnv().AWS_REGION});}
export async function signQuarantineUpload(key:string,contentType:string,bytes:number){const bucket=parseEnv().G2W_BUCKET;if(!bucket)throw new Error("Image storage is not configured");return createPresignedPost(s3(),{Bucket:bucket,Key:key,Expires:300,Fields:{"Content-Type":contentType},Conditions:[["content-length-range",1,bytes],["eq","$Content-Type",contentType],["eq","$key",key]]});}
export async function signImageRead(key:string){const bucket=parseEnv().G2W_BUCKET;if(!bucket)throw new Error("Image storage is not configured");return getSignedUrl(s3(),new GetObjectCommand({Bucket:bucket,Key:key}),{expiresIn:300});}
export async function readPrivateImage(key:string){const bucket=parseEnv().G2W_BUCKET;if(!bucket)throw new Error("Image storage is not configured");const object=await s3().send(new GetObjectCommand({Bucket:bucket,Key:key}));if(!object.Body)throw new Error("Photo is unavailable");return{body:object.Body.transformToWebStream(),contentType:object.ContentType||"application/octet-stream"};}

export async function deletePrivateImages(keys: string[]) {
  const bucket = parseEnv().G2W_BUCKET;
  if (!bucket) throw new Error("Image storage is not configured");
  const result = await s3().send(new DeleteObjectsCommand({
    Bucket: bucket,
    Delete: { Objects: keys.map(Key => ({ Key })), Quiet: true },
  }));
  if (result.Errors?.length) {
    const error = new Error("S3 could not delete all photo objects");
    error.name = `S3Delete_${result.Errors[0].Code ?? "UnknownError"}`;
    throw error;
  }
}
