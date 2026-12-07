"use client";

import { useCallback } from "react";
import { useDropzone } from "react-dropzone";

interface DropZoneProps {
  onFilesSelected: (files: File[]) => void;
  connected: boolean;
}

export function DropZone({ onFilesSelected, connected }: DropZoneProps) {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (connected && acceptedFiles.length > 0) {
        onFilesSelected(acceptedFiles);
      }
    },
    [connected, onFilesSelected]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    disabled: !connected,
    multiple: true,
  });

  return (
    <div
      {...getRootProps()}
      role="button"
      tabIndex={connected ? 0 : -1}
      aria-disabled={!connected}
      aria-label="Drop files or videos here or tap to browse"
      className={`flex min-h-36 flex-col items-center justify-center gap-1.5 rounded-base border-2 border-dashed border-border px-5 py-8 text-center transition-colors ${
        !connected
          ? "cursor-not-allowed bg-secondary-background"
          : isDragActive
            ? "cursor-pointer bg-main/25"
            : "cursor-pointer bg-secondary-background hover:bg-background/65"
      }`}
    >
      <input {...getInputProps()} />
      <p className="text-base font-heading text-foreground">
        {isDragActive ? "Drop files to send now" : "Drop files or videos here"}
      </p>
      <p className="text-xs text-foreground/55">
        {connected
          ? "or tap to browse · up to 100 MB per file"
          : "or tap to browse · enabled after you connect"}
      </p>
    </div>
  );
}
