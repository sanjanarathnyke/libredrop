"use client";

import { Check, Download, X } from "lucide-react";
import { formatBytes, type TransferItem } from "@/lib/protocol";

interface TransferListProps {
  transfers: TransferItem[];
  onClearCompleted?: () => void;
}

export function TransferList({
  transfers,
  onClearCompleted,
}: TransferListProps) {
  const hasCompleted = transfers.some(
    (t) => t.status === "done" || t.status === "error"
  );

  return (
    <div id="transfers" className="scroll-mt-6 pt-1">
      <div className="flex items-center justify-between border-b-2 border-border pb-2.5">
        <h3 className="text-base font-heading text-foreground">Transfers</h3>
        {hasCompleted && onClearCompleted && (
          <button
            type="button"
            onClick={onClearCompleted}
            className="text-xs font-heading text-foreground/65 underline underline-offset-2 hover:text-foreground"
          >
            Clear
          </button>
        )}
      </div>

      {transfers.length === 0 ? (
        <p className="py-8 text-center text-xs text-foreground/55">
          No transfers in this session yet.
        </p>
      ) : (
        <ul className="divide-y-2 divide-border">
          {transfers.map((item) => {
            const percent =
              item.size > 0
                ? Math.min(
                    100,
                    Math.round((item.bytesHandled / item.size) * 100)
                  )
                : item.status === "done"
                  ? 100
                  : 0;

            const isTransferring =
              item.status === "queued" || item.status === "transferring";
            const isDone = item.status === "done";
            const isError = item.status === "error";

            const subtitle = `${item.peerCode ? `${item.direction === "send" ? "To" : "From"} ${item.peerCode} · ` : ""}${
              isError
                ? item.error || "Connection lost"
                : isTransferring
                  ? `${formatBytes(item.bytesHandled)} of ${formatBytes(item.size)}`
                  : formatBytes(item.size)
            }`;

            const barFillClass = isError
              ? "bg-[#f56565]"
              : isDone
                ? "bg-main"
                : "bg-[#4db8ff]";

            const barWidth = isError
              ? `${Math.max(percent, 28)}%`
              : isDone
                ? "100%"
                : `${percent}%`;

            return (
              <li key={item.id} className="py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-heading text-foreground">
                      {item.name}
                    </p>
                    <p className="mt-0.5 text-xs text-foreground/60">
                      {subtitle}
                    </p>
                  </div>

                  {isTransferring && (
                    <span className="inline-flex h-7 shrink-0 items-center justify-center rounded-full border-2 border-border bg-[#5bc0ff] px-3.5 text-xs font-heading text-foreground">
                      {item.direction === "send" ? "Sending" : "Receiving"}
                    </span>
                  )}

                  {isDone && item.direction === "send" && (
                    <span className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-full border-2 border-border bg-main px-3 text-xs font-heading text-foreground">
                      <Check className="size-3.5 stroke-[2.5]" />
                      Done
                    </span>
                  )}

                  {isDone &&
                    item.direction === "receive" &&
                    (item.blobUrl ? (
                      <a
                        href={item.blobUrl}
                        download={item.name}
                        title={`Download ${item.name}`}
                        className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-full border-2 border-border bg-main px-3 text-xs font-heading text-foreground shadow-[2px_2px_0px_0px_#000] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none"
                      >
                        <Download className="size-3.5 stroke-[2.5]" />
                        Save
                      </a>
                    ) : (
                      <span className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-full border-2 border-border bg-main px-3 text-xs font-heading text-foreground">
                        <Check className="size-3.5 stroke-[2.5]" />
                        Done
                      </span>
                    ))}

                  {isError && (
                    <span className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-full border-2 border-border bg-[#f56565] px-3 text-xs font-heading text-foreground">
                      <X className="size-3.5 stroke-[2.5]" />
                      Failed
                    </span>
                  )}
                </div>

                <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full border-2 border-border bg-secondary-background">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${barFillClass}`}
                    style={{ width: barWidth }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
