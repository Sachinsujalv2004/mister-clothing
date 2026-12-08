"use client";
import { useState } from "react";
import { uploadStockPhoto } from "./photo-manager";

export function ImageUploader({ itemId }: { itemId: string }) {
  const [message, setMessage] = useState("");

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setMessage("Preparing secure upload…");
    try {
      await uploadStockPhoto(itemId, file);
      setMessage("Uploaded securely. Processing may take a few seconds.");
      setTimeout(() => location.reload(), 2500);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed before processing.");
    }
  }

  return <label className="image-upload">Add image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload}/><span role="status">{message}</span></label>;
}
