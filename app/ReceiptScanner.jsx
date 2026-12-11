"use client";

import { useEffect, useRef, useState } from "react";

const MAX_SIDE = 1600; // pixels: still readable, and small enough to upload fast

// Shrinks the photo in the browser and returns it as base64 JPEG.
async function shrinkPhoto(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff"; // see-through PNGs would turn black as JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
}

export default function ReceiptScanner({ hasItems, onScan }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState("");

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const scan = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so the same photo can be picked again
    if (!file) return;
    if (hasItems && !window.confirm("Replace the items you have now with the ones from this receipt?")) return;

    setError("");
    setBusy(true);
    try {
      let image;
      try {
        image = await shrinkPhoto(file);
      } catch {
        setError("This photo can't be opened here. Try a JPG or PNG.");
        return;
      }
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image, mediaType: "image/jpeg" }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setError(data?.error || "The receipt couldn't be read. Try again, or type the items in.");
        return;
      }
      setPreview(URL.createObjectURL(file));
      onScan(data);
    } catch {
      setError("Couldn't connect. Check your internet and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="scanner">
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={scan} aria-label="Receipt photo" />
      <button type="button" className="scan-button" disabled={busy} aria-busy={busy} onClick={() => inputRef.current.click()}>
        {busy ? "Reading your receipt…" : preview ? "Scan another receipt" : "Scan a receipt"}
      </button>
      <p className="hint" role="status">
        {busy
          ? "This can take up to a minute."
          : "Your photo is sent to Claude AI to be read. SplitSnap doesn't save it."}
      </p>
      {error && <p className="warn" role="alert">{error}</p>}
      {preview && (
        <details className="receipt-photo">
          <summary>Show receipt photo</summary>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="The receipt you scanned" />
        </details>
      )}
    </div>
  );
}
