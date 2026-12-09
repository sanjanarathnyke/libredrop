"use client";

import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { Loader2, Radio, RefreshCw, Unplug, Users, X } from "lucide-react";
import { toast } from "sonner";
import { useBroadcastContext } from "@/components/peer-provider";
import { useSiteOrigin } from "@/hooks/use-site-origin";
import { copyText } from "@/lib/clipboard";
import { extractCodeFromInput, normalizeDisplayCode } from "@/lib/protocol";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DropZone } from "@/components/drop-zone";
import { TransferList } from "@/components/transfer-list";

export function BroadcastBox() {
  const {
    role,
    broadcastCode,
    listeners,
    pendingRequest,
    listenerStatus,
    targetCode,
    roomPeers,
    errorMessage,
    transfers,
    joinBroadcast,
    allowListener,
    declineListener,
    kickListener,
    sendBroadcastFiles,
    clearCompletedTransfers,
    resetBroadcast,
  } = useBroadcastContext();

  const searchParams = useSearchParams();
  const prefillCode = searchParams.get("id")?.trim() ?? "";

  const [mode, setMode] = useState<"host" | "join">(
    prefillCode ? "join" : "host"
  );
  const [inputCode, setInputCode] = useState(() =>
    prefillCode ? normalizeDisplayCode(prefillCode).toUpperCase() : ""
  );
  const [copied, setCopied] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const { siteUrl, isPublicOrigin } = useSiteOrigin();

  // QR opens the join tab with the host's broadcast ID pre-filled (still requires tapping Join)
  const inviteUrl =
    broadcastCode && siteUrl
      ? `${siteUrl}/broadcast?id=${encodeURIComponent(broadcastCode)}`
      : "";

  const handleAnimatedDisconnect = () => {
    if (isDisconnecting) return;
    setIsDisconnecting(true);
    setTimeout(() => {
      resetBroadcast();
      setIsDisconnecting(false);
    }, 550);
  };

  const handleCopyId = async () => {
    if (!broadcastCode) return;
    if (await copyText(broadcastCode)) {
      setCopied(true);
      toast.success("Broadcast ID copied");
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error("Could not copy Broadcast ID");
    }
  };

  const handleCopyInviteLink = async () => {
    if (!inviteUrl) return;
    if (await copyText(inviteUrl)) {
      setCopiedInvite(true);
      toast.success(
        "Invite link copied — send it to devices joining your broadcast"
      );
      setTimeout(() => setCopiedInvite(false), 2000);
    } else {
      toast.error("Could not copy invite link");
    }
  };

  const handlePaste = async () => {
    if (typeof navigator !== "undefined" && navigator.clipboard?.readText) {
      try {
        const text = await navigator.clipboard.readText();
        const parsed = extractCodeFromInput(text);
        if (parsed) {
          setInputCode(parsed.toUpperCase());
          return;
        }
      } catch {
        // Ignore
      }
    }
    toast.error("Press Ctrl+V (or long-press) to paste the Broadcast ID.");
  };

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = extractCodeFromInput(inputCode);
    if (!parsed) {
      toast.error("Enter a valid 6-character Broadcast ID.");
      return;
    }
    joinBroadcast(parsed);
  };

  return (
    <>
      <div className="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-[1.08fr_1fr]">
        {/* Left Card: Broadcast Room / Join */}
        <Card className="w-full gap-0 bg-secondary-background py-0">
          <CardContent className="p-6">
            {role === "host" ? (
              <div className="flex flex-col gap-4">
                <div className="grid w-full grid-cols-2 gap-1.5 rounded-base border-2 border-border bg-secondary-background p-1.5">
                  <button
                    type="button"
                    onClick={() => setMode("host")}
                    className={`flex h-10 items-center justify-center rounded-base text-sm font-heading transition-all ${
                      mode === "host"
                        ? "border-2 border-border bg-main text-main-foreground shadow-[3px_3px_0px_0px_#000]"
                        : "border-2 border-transparent text-foreground hover:bg-background/50"
                    }`}
                  >
                    Host Broadcast
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("join")}
                    className={`flex h-10 items-center justify-center rounded-base text-sm font-heading transition-all ${
                      mode === "join"
                        ? "border-2 border-border bg-main text-main-foreground shadow-[3px_3px_0px_0px_#000]"
                        : "border-2 border-transparent text-foreground hover:bg-background/50"
                    }`}
                  >
                    Join Broadcast
                  </button>
                </div>

                {mode === "host" ? (
                  <>
                    <div className="flex w-full items-center justify-between gap-3 rounded-base border-2 border-border bg-secondary-background px-4 py-3 shadow-shadow">
                      <div className="text-left">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground/55">
                          Broadcast ID (Multicast only)
                        </p>
                        <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-[0.22em] text-foreground">
                          {broadcastCode ?? "······"}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!broadcastCode}
                        onClick={handleCopyId}
                        className="shrink-0 rounded-base border-2 border-border bg-secondary-background px-3.5 py-2 text-xs font-heading text-foreground shadow-[3px_3px_0px_0px_#000] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none disabled:pointer-events-none disabled:opacity-50"
                      >
                        {copied ? "Copied" : "Copy ID"}
                      </button>
                    </div>

                    <div className="my-1 flex size-56 items-center justify-center self-center rounded-base border-2 border-border bg-white p-4">
                      {inviteUrl ? (
                        <QRCodeSVG value={inviteUrl} size={190} level="M" />
                      ) : (
                        <span className="text-sm text-foreground/55">
                          Generating ID...
                        </span>
                      )}
                    </div>

                    <div className="w-full space-y-1.5">
                      <Button
                        type="button"
                        size="lg"
                        className="h-12 w-full text-base font-heading"
                        disabled={!inviteUrl}
                        onClick={handleCopyInviteLink}
                      >
                        {copiedInvite ? "Copied invite link" : "Copy invite link"}
                      </Button>
                      {inviteUrl && (
                        <p className="truncate text-center font-mono text-[11px] text-foreground/65">
                          {isPublicOrigin ? "Public: " : "Local Wi-Fi: "}
                          {inviteUrl}
                        </p>
                      )}
                    </div>

                    <div className="rounded-base border-2 border-border bg-background/60 p-4">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-2 text-sm font-heading">
                          <Users className="size-4" />
                          Connected devices ({listeners.length})
                        </span>
                        {listeners.length > 0 && (
                          <button
                            type="button"
                            disabled={isDisconnecting}
                            onClick={handleAnimatedDisconnect}
                            className="inline-flex items-center gap-1 text-xs font-heading text-red-600 underline underline-offset-2 disabled:opacity-60"
                          >
                            {isDisconnecting ? (
                              <>
                                <Loader2 className="size-3 animate-spin" />
                                Ending...
                              </>
                            ) : (
                              "End all"
                            )}
                          </button>
                        )}
                      </div>

                      {listeners.length === 0 ? (
                        <p className="mt-2 text-xs text-foreground/65">
                          Share your Broadcast ID with multiple devices. They
                          can join in receive-only mode.
                        </p>
                      ) : (
                        <ul className="mt-3 space-y-2">
                          {listeners.map((l) => (
                            <li
                              key={l.peerId}
                              className="flex items-center justify-between rounded-base border-2 border-border bg-secondary-background px-3 py-2"
                            >
                              <span className="font-mono text-sm font-bold tracking-wider">
                                {l.code}
                              </span>
                              <button
                                type="button"
                                onClick={() => kickListener(l.peerId)}
                                title="Remove device"
                                className="flex size-7 items-center justify-center rounded-base border-2 border-border bg-[#f56565] text-foreground"
                              >
                                <X className="size-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="w-full rounded-base border-2 border-border bg-[#fbd24c] px-4 py-3 text-center text-sm font-heading text-foreground">
                      {listeners.length > 0
                        ? `Ready — broadcasting to ${listeners.length} ${listeners.length === 1 ? "device" : "devices"}`
                        : "Waiting for devices to join broadcast..."}
                    </div>
                  </>
                ) : (
                  <form
                    onSubmit={handleJoinSubmit}
                    className="flex w-full flex-col gap-3.5 pt-1"
                  >
                    <div className="flex items-center justify-between gap-3 rounded-base border-2 border-border bg-secondary-background px-4 py-3 shadow-shadow">
                      <div className="min-w-0 flex-1 text-left">
                        <label
                          htmlFor="join-broadcast-id"
                          className="block text-[11px] font-semibold uppercase tracking-wider text-foreground/55"
                        >
                          Host&apos;s Broadcast ID
                        </label>
                        <input
                          id="join-broadcast-id"
                          type="text"
                          value={inputCode}
                          onChange={(e) =>
                            setInputCode(e.target.value.toUpperCase())
                          }
                          placeholder="9KM2PQ"
                          autoCapitalize="characters"
                          autoCorrect="off"
                          spellCheck={false}
                          autoFocus
                          className="mt-0.5 w-full bg-transparent font-mono text-2xl font-extrabold tracking-[0.22em] text-foreground placeholder:text-foreground/25 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handlePaste}
                        className="shrink-0 rounded-base border-2 border-border bg-secondary-background px-3.5 py-2 text-xs font-heading text-foreground shadow-[3px_3px_0px_0px_#000] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none"
                      >
                        Paste
                      </button>
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      className="h-12 w-full text-base font-heading"
                      disabled={!inputCode.trim()}
                    >
                      Join broadcast
                    </Button>
                  </form>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-4 py-6 text-center">
                {listenerStatus === "connecting" && (
                  <>
                    <Loader2 className="size-10 animate-spin" />
                    <div className="space-y-1">
                      <h2 className="text-xl font-heading">
                        Joining broadcast {targetCode}...
                      </h2>
                      <p className="text-sm text-foreground/75">
                        Waiting for host to tap Allow.
                      </p>
                    </div>
                  </>
                )}

                {listenerStatus === "connected" && (
                  <>
                    <span className="flex size-12 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground shadow-shadow">
                      <Radio className="size-6" />
                    </span>
                    <div className="space-y-1">
                      <h2 className="text-xl font-heading">
                        Listening to {targetCode}
                      </h2>
                      <p className="text-sm text-foreground/75">
                        Receive-only mode. Files sent by the host appear on the
                        right.
                      </p>
                    </div>

                    <div className="w-full rounded-base border-2 border-border bg-background/60 p-4 text-left">
                      <span className="flex items-center gap-2 text-sm font-heading">
                        <Users className="size-4" />
                        Connected devices ({roomPeers.length + 1})
                      </span>
                      <ul className="mt-3 space-y-2">
                        <li className="flex items-center justify-between rounded-base border-2 border-border bg-secondary-background px-3 py-2">
                          <span className="font-mono text-sm font-bold tracking-wider">
                            {targetCode}
                          </span>
                          <span className="rounded-full border-2 border-border bg-[#fbd24c] px-2.5 py-0.5 text-[11px] font-heading">
                            Host
                          </span>
                        </li>
                        {roomPeers.map((code) => (
                          <li
                            key={code}
                            className="flex items-center justify-between rounded-base border-2 border-border bg-secondary-background px-3 py-2"
                          >
                            <span className="font-mono text-sm font-bold tracking-wider">
                              {code}
                            </span>
                            {code === broadcastCode && (
                              <span className="rounded-full border-2 border-border bg-main px-2.5 py-0.5 text-[11px] font-heading">
                                You
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}

                {(listenerStatus === "disconnected" ||
                  listenerStatus === "error") && (
                  <div className="space-y-1">
                    <h2 className="text-xl font-heading">
                      {listenerStatus === "error"
                        ? "Could not join"
                        : "Broadcast ended"}
                    </h2>
                    <p className="text-sm text-foreground/75">
                      {errorMessage || "The host ended the broadcast."}
                    </p>
                  </div>
                )}

                <Button
                  variant="neutral"
                  className="w-full"
                  disabled={isDisconnecting}
                  onClick={handleAnimatedDisconnect}
                >
                  {isDisconnecting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Disconnecting...
                    </>
                  ) : listenerStatus === "connected" ? (
                    <>
                      <Unplug className="size-4" />
                      Leave broadcast
                    </>
                  ) : (
                    <>
                      <RefreshCw className="size-4" />
                      Back
                    </>
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Card: Broadcast files + Transfers */}
        <Card className="w-full gap-0 bg-secondary-background py-0">
          <CardContent className="space-y-5 p-6">
            <h2 className="text-xl font-heading text-foreground">
              {role === "listener" ? "Broadcast files" : "Send to all"}
            </h2>

            {role === "host" && (
              <DropZone
                onFilesSelected={sendBroadcastFiles}
                connected={listeners.length > 0}
              />
            )}

            <TransferList
              transfers={transfers}
              onClearCompleted={clearCompletedTransfers}
            />
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={Boolean(pendingRequest)}
        onOpenChange={(open) => {
          if (!open && pendingRequest) {
            declineListener(pendingRequest.peerId);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Allow {pendingRequest?.code} to join broadcast?
            </DialogTitle>
            <DialogDescription>
              Device{" "}
              <strong className="font-mono">{pendingRequest?.code}</strong>{" "}
              wants to join your broadcast in receive-only mode.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="neutral"
              size="lg"
              onClick={() =>
                pendingRequest && declineListener(pendingRequest.peerId)
              }
            >
              Decline
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={() =>
                pendingRequest && allowListener(pendingRequest.peerId)
              }
            >
              Allow
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
