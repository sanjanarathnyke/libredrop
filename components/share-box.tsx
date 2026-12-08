"use client";

import { useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Link2,
  Loader2,
  RefreshCw,
  Unplug,
  Users,
} from "lucide-react";
import { usePeerContext } from "@/components/peer-provider";
import { normalizeDisplayCode } from "@/lib/protocol";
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
import { QrPanel } from "@/components/qr-panel";
import { DropZone } from "@/components/drop-zone";
import { TransferList } from "@/components/transfer-list";

export function ShareBox() {
  const searchParams = useSearchParams();
  const params = useParams<{ code?: string }>();
  const router = useRouter();

  // If opened from a QR scan (/?id=CODE) or legacy /CODE link, pre-fill Enter ID tab WITHOUT auto-sending a request
  const rawPathCode = typeof params?.code === "string" ? params.code : null;
  const prefillCode =
    searchParams.get("id") || searchParams.get("to") || rawPathCode;

  const {
    status,
    channelReady,
    shareCode,
    activeTargetCode,
    incomingPeerCode,
    errorMessage,
    transfers,
    connectToCode,
    acceptConnection,
    rejectConnection,
    sendFiles,
    clearCompletedTransfers,
    disconnect,
    resetSession,
  } = usePeerContext();

  const [isDisconnecting, setIsDisconnecting] = useState(false);

  const handleDisconnect = () => {
    if (isDisconnecting) return;
    setIsDisconnecting(true);
    setTimeout(() => {
      disconnect();
      setIsDisconnecting(false);
    }, 550);
  };

  const handleJoinCode = (code: string) => {
    connectToCode(code);
  };

  const handleNewSession = () => {
    resetSession();
    if (prefillCode) {
      router.replace("/");
    }
  };

  const handleRetryTarget = () => {
    if (activeTargetCode) {
      connectToCode(activeTargetCode);
    } else {
      handleNewSession();
    }
  };

  const connectedPeerLabel = activeTargetCode
    ? normalizeDisplayCode(activeTargetCode)
    : incomingPeerCode ?? shareCode;

  return (
    <>
      <div className="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-[1.08fr_1fr]">
        {/* Left Card: Connection / QR & Share ID */}
        <Card className="w-full gap-0 bg-secondary-background py-0">
          <CardContent className="p-6">
            {(status === "waiting" || status === "request") && (
              <QrPanel
                shareCode={shareCode}
                initialJoinCode={prefillCode}
                onJoinCode={handleJoinCode}
              />
            )}

            {status === "connecting" && (
              <div className="flex flex-col items-center justify-center gap-4 py-10 text-center">
                <Loader2 className="h-10 w-10 animate-spin" />
                {activeTargetCode ? (
                  <div className="space-y-1.5">
                    <h2 className="text-xl font-heading">
                      {channelReady
                        ? `Waiting for ${normalizeDisplayCode(activeTargetCode)} to allow...`
                        : `Reaching ${normalizeDisplayCode(activeTargetCode)}...`}
                    </h2>
                    <p className="text-sm text-foreground/75">
                      {channelReady
                        ? `Ask your friend (${normalizeDisplayCode(activeTargetCode)}) to tap "Allow" on their screen.`
                        : "Sending connection request..."}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <h2 className="text-xl font-heading">
                      Finishing connection...
                    </h2>
                    <p className="text-sm text-foreground/75">
                      Opening direct file-transfer channel...
                    </p>
                  </div>
                )}
                <div className="w-full rounded-base border-2 border-border bg-[#fbd24c] px-4 py-3 text-center text-sm font-heading text-foreground">
                  Waiting for permission from other device...
                </div>
                <Button
                  variant="neutral"
                  className="w-full"
                  onClick={handleNewSession}
                >
                  Cancel
                </Button>
              </div>
            )}

            {status === "connected" && (
              <div
                className={`flex flex-col gap-4 transition-all duration-300 ${
                  isDisconnecting ? "scale-[0.98] opacity-60" : ""
                }`}
              >
                <div className="rounded-base border-2 border-border bg-secondary-background px-4 py-3 shadow-shadow">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground/55">
                    Connected peer ID
                  </p>
                  <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-[0.22em] text-foreground">
                    {connectedPeerLabel ?? "ACTIVE"}
                  </p>
                </div>

                <div className="w-full rounded-base border-2 border-border bg-background/60 p-4 text-left">
                  <span className="flex items-center gap-2 text-sm font-heading">
                    <Users className="size-4" />
                    Connected devices (2)
                  </span>
                  <ul className="mt-3 space-y-2">
                    <li className="flex items-center justify-between rounded-base border-2 border-border bg-secondary-background px-3 py-2">
                      <span className="font-mono text-sm font-bold tracking-wider">
                        {shareCode ?? "······"}
                      </span>
                      <span className="rounded-full border-2 border-border bg-main px-2.5 py-0.5 text-[11px] font-heading">
                        You
                      </span>
                    </li>
                    <li className="flex items-center justify-between rounded-base border-2 border-border bg-secondary-background px-3 py-2">
                      <span className="font-mono text-sm font-bold tracking-wider">
                        {connectedPeerLabel ?? "PEER"}
                      </span>
                      <span className="rounded-full border-2 border-border bg-[#5bc0ff] px-2.5 py-0.5 text-[11px] font-heading">
                        Peer
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="w-full rounded-base border-2 border-border bg-main px-4 py-3.5 text-center text-sm font-heading text-main-foreground">
                  Connected — drop or select files to send
                </div>

                <Button
                  type="button"
                  variant="neutral"
                  size="lg"
                  className="h-11 w-full"
                  disabled={isDisconnecting}
                  onClick={handleDisconnect}
                >
                  {isDisconnecting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Disconnecting...
                    </>
                  ) : (
                    <>
                      <Unplug className="h-4 w-4" />
                      Disconnect
                    </>
                  )}
                </Button>
              </div>
            )}

            {status === "disconnected" && (
              <div className="flex flex-col items-center justify-center gap-4 py-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-base border-2 border-border bg-background shadow-shadow">
                  <Link2 className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-xl font-heading">Session ended</h2>
                  <p className="text-sm text-foreground/75">
                    The other device disconnected.
                  </p>
                </div>
                <Button
                  size="lg"
                  className="h-12 w-full"
                  onClick={handleNewSession}
                >
                  <RefreshCw className="h-4 w-4" />
                  New session
                </Button>
              </div>
            )}

            {status === "error" && (
              <div className="flex flex-col items-center justify-center gap-4 py-8 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-base border-2 border-border bg-[#f56565] text-black shadow-shadow">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-xl font-heading">Connection failed</h2>
                  <p className="text-sm text-foreground/75">
                    {errorMessage || "Something went wrong. Please try again."}
                  </p>
                </div>
                <div className="flex w-full flex-wrap items-center justify-center gap-2">
                  {activeTargetCode && (
                    <Button
                      variant="neutral"
                      size="lg"
                      className="h-11 flex-1"
                      onClick={handleNewSession}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Back
                    </Button>
                  )}
                  <Button
                    size="lg"
                    className="h-11 flex-1"
                    onClick={handleRetryTarget}
                  >
                    <RefreshCw className="h-4 w-4" />
                    {activeTargetCode
                      ? `Retry ${normalizeDisplayCode(activeTargetCode)}`
                      : "Try again"}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Card: Send files + Transfers */}
        <Card className="w-full gap-0 bg-secondary-background py-0">
          <CardContent className="space-y-5 p-6">
            <h2 className="text-xl font-heading text-foreground">Send files</h2>

            <DropZone
              onFilesSelected={sendFiles}
              connected={status === "connected"}
            />

            <TransferList
              transfers={transfers}
              onClearCompleted={clearCompletedTransfers}
            />
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={status === "request"}
        onOpenChange={(open) => {
          if (!open && status === "request") {
            rejectConnection();
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Allow connection
              {incomingPeerCode ? ` from ${incomingPeerCode}` : ""}?
            </DialogTitle>
            <DialogDescription>
              {incomingPeerCode ? (
                <>
                  Device <strong className="font-mono">{incomingPeerCode}</strong>{" "}
                  wants permission to connect and send you files.
                </>
              ) : (
                "Another device wants permission to connect and send you files."
              )}{" "}
              Tap <strong>Allow</strong> to connect.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="neutral"
              size="lg"
              onClick={rejectConnection}
            >
              Decline
            </Button>
            <Button type="button" size="lg" onClick={acceptConnection}>
              Allow
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
