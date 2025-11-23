"use client";

import { useRef, useState } from "react";

type Props = {
  onFileSelected?: (file: File) => void;
};

export default function FileUpload({ onFileSelected }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const handlePick = () => {
    inputRef.current?.click();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) return;
    setSelectedFile(file);
    onFileSelected?.(file);
    // Auto-upload on selection
    void uploadFile(file);
  };

  const uploadFile = async (file: File) => {
    try {
      setUploading(true);
      setUploadError(null);
      setUploadSuccess(null);

      const form = new FormData();
      form.append("file", file);

      const res = await fetch("http://localhost:8000/upload", {
        method: "POST",
        body: form,
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `Upload failed with status ${res.status}`);
      }

      let message = "Uploaded successfully";
      try {
        const data = await res.json();
        if (typeof data === "object" && data) {
          if ((data as any).path) message = `Uploaded to ${(data as any).path}`;
          else if ((data as any).message) message = String((data as any).message);
        }
      } catch (_) {
        // Non-JSON response; ignore
      }

      setUploadSuccess(message);
    } catch (err: any) {
      setUploadError(err?.message ?? "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4 p-6">
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={handleChange}
      />

      <button
        type="button"
        onClick={handlePick}
        className="rounded-md bg-black px-5 py-3 text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed dark:bg-zinc-200 dark:text-black dark:hover:bg-zinc-300"
        disabled={uploading}
      >
        {uploading ? "Uploading…" : "Upload PDF"}
      </button>

      {selectedFile ? (
        <div className="w-full max-w-sm rounded-md border border-zinc-200 p-3 text-sm text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">
          Selected: {selectedFile.name}
        </div>
      ) : (
        <p className="max-w-sm text-center text-sm text-zinc-500 dark:text-zinc-400">
          Choose a PDF to start chatting with your document.
        </p>
      )}

      {uploadError && (
        <div className="w-full max-w-sm rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/30 dark:text-red-300">
          {uploadError}
        </div>
      )}

      {uploadSuccess && (
        <div className="w-full max-w-sm rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700 dark:border-green-800 dark:bg-green-900/30 dark:text-green-300">
          {uploadSuccess}
        </div>
      )}
    </div>
  );
}