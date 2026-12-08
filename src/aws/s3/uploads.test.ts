import { afterEach, describe, expect, it, vi } from "vitest";
import { DeleteObjectsCommand, S3Client } from "@aws-sdk/client-s3";
import { deletePrivateImages, validateUpload, quarantineKey, finalImageKeys } from "./uploads";

vi.mock("@/config/env", () => ({parseEnv: () => ({AWS_REGION: "ap-south-1", G2W_BUCKET: "images"})}));
afterEach(() => vi.restoreAllMocks());

describe("image upload controls", () => {
  it("accepts bounded JPEG, PNG and WebP declarations", () => {
    expect(validateUpload({contentType:"image/jpeg",bytes:8*1024*1024,imageCount:7,reservedBytes:0,workspaceBytes:0})).toEqual({ok:true});
  });

  it("rejects unsupported types, oversized files and quota overflow", () => {
    expect(validateUpload({contentType:"image/svg+xml",bytes:100,imageCount:0,reservedBytes:0,workspaceBytes:0}).ok).toBe(false);
    expect(validateUpload({contentType:"image/png",bytes:8*1024*1024+1,imageCount:0,reservedBytes:0,workspaceBytes:0}).ok).toBe(false);
    expect(validateUpload({contentType:"image/png",bytes:1024,imageCount:0,reservedBytes:0,workspaceBytes:5*1024*1024*1024}).ok).toBe(false);
  });
  it("accepts another photo regardless of the existing photo count",()=>{
    expect(validateUpload({contentType:"image/png",bytes:1024,imageCount:1000,reservedBytes:0,workspaceBytes:0})).toEqual({ok:true});
  });

  it("scopes immutable keys to workspace, item and image IDs", () => {
    expect(quarantineKey("ws","item","image")).toBe("quarantine/workspaces/ws/items/item/images/image/source");
    expect(finalImageKeys("ws","item","image","v1")).toEqual({original:"workspaces/ws/items/item/images/image/v1/original",display:"workspaces/ws/items/item/images/image/v1/display.webp",thumbnail:"workspaces/ws/items/item/images/image/v1/thumbnail.webp"});
  });
});

it("treats an S3 per-object deletion error as a failed cleanup", async () => {
  const first = "workspaces/ws/items/item/images/image/v1/original.jpg";
  const second = "workspaces/ws/items/item/images/image/v1/display.jpg";
  const send = vi.spyOn(S3Client.prototype, "send").mockResolvedValue({Errors:[{Key:second,Code:"AccessDenied"}]});
  await expect(deletePrivateImages([first,second])).rejects.toThrow("S3 could not delete all photo objects");
  const [command] = send.mock.calls[0];
  expect(command).toBeInstanceOf(DeleteObjectsCommand);
  expect(command.input).toEqual({Bucket:"images",Delete:{Objects:[{Key:first},{Key:second}],Quiet:true}});
});
