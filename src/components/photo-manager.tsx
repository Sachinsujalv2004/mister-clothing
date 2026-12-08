"use client";
import { useRef, useState } from "react";
import { logPhotoError } from "@/domain/photo-diagnostics";
const MAX_BYTES = 8 * 1024 * 1024,
  ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
export function validatePhotoFiles(files: File[], existingCount: number) {
  const accepted: File[] = [],
    errors: string[] = [];
  void existingCount;
  for (const file of files) {
    if (!ALLOWED.has(file.type)) {
      errors.push(`${file.name} is not JPEG, PNG or WebP`);
      continue;
    }
    if (file.size > MAX_BYTES) {
      errors.push(`${file.name} is larger than 8 MB`);
      continue;
    }
    accepted.push(file);
  }
  return { accepted, errors };
}
export async function uploadStockPhoto(itemId: string, file: File) {
  let step = "upload-intent";
  let response: Response | undefined;
  let imageId: string | undefined;
  let storageCode: string | undefined;
  let storageRequestId: string | undefined;
  try {
    response = await fetch("/api/uploads/intent", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ itemId, contentType: file.type, bytes: file.size }) });
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || "Upload was rejected");
    step = "prepare-upload";
    const { imageId: issuedId, upload: target } = await response.json();
    if (typeof issuedId === "string") imageId = issuedId;
    const body = new FormData();
    for (const [key, value] of Object.entries(target.fields as Record<string, string>)) body.append(key, value);
    body.append("file", file);

    step = "upload-to-s3";
    response = undefined;
    response = await fetch(target.url, { method: "POST", body });
    if (!response.ok) {
      const xml = await response.text().catch(() => "");
      storageCode = xml.match(/<Code>([A-Za-z0-9_-]{1,80})<\/Code>/)?.[1];
      storageRequestId = xml.match(/<RequestId>([A-Za-z0-9_-]{1,80})<\/RequestId>/)?.[1];
      throw new Error("S3 did not accept the upload");
    }
  } catch (error) {
    logPhotoError(step, {
      method: "POST", endpoint: step === "upload-to-s3" ? "S3" : "/api/uploads/intent",
      itemId, imageId, contentType: file.type, bytes: file.size, storageCode, storageRequestId,
    }, error, response);
    throw error;
  }
}
export function PhotoManager({
  itemId,
  existingCount = 0,
  onUploaded,
}: {
  itemId: string;
  existingCount?: number;
  onUploaded?: () => void;
}) {
  const input = useRef<HTMLInputElement>(null),
    [messages, setMessages] = useState<string[]>([]),
    [busy, setBusy] = useState(false);
  async function upload(files: File[]) {
    const checked = validatePhotoFiles(files, existingCount);
    setMessages(checked.errors);
    if (!checked.accepted.length) return;
    setBusy(true);
    const next = [...checked.errors];
    let uploaded = 0;
    for (const file of checked.accepted) {
      try {
        await uploadStockPhoto(itemId, file);
        uploaded++;
        next.push(`${file.name} uploaded securely and is processing.`);
      } catch (error) {
        next.push(
          `${file.name}: ${error instanceof Error ? error.message : "Upload failed"}`,
        );
      }
      setMessages([...next]);
    }
    setBusy(false);
    if (input.current) input.current.value = "";
    if (uploaded) onUploaded?.();
  }
  return (
    <div className="photo-manager">
      <label className="image-upload">
        Upload photos
        <input
          ref={input}
          aria-label="Upload photos"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          capture={undefined}
          disabled={busy}
          onChange={(event) => void upload(Array.from(event.target.files || []))}
        />
        <span>
          {busy
            ? "Uploading securely…"
            : `${existingCount} ${existingCount === 1 ? "photo" : "photos"} · JPEG, PNG or WebP · 8 MB each · No photo count limit`}
        </span>
      </label>
      {messages.length ? (
        <ul className="upload-messages" aria-live="polite">
          {messages.map((message, index) => (
            <li key={`${message}-${index}`}>{message}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
