"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Link2,
  Loader2,
  RefreshCw,
  Unplug,
} from "lucide-react";
import { usePeer } from "@/hooks/use-peer";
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

  const rawPathCode = typeof params?.code === "string" ? params.code : null;
  const urlTargetCode = rawPathCode || searchParams.get("to");

  const {
    status,
    channelReady,
    shareCode,
    activeTargetCode,
    errorMessage,
    transfers,
    connectToCode,
    acceptConnection,
    rejectConnection,
    sendFiles,
    clearCompletedTransfers,
    disconnect,
    resetSession,
  } = usePeer(urlTargetCode);

  const handleJoinCode = (code: string) => {
    connectToCode(code);
  };

  const handleNewSession = () => {
    resetSession();
    if (urlTargetCode) {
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

  const activeSessionLabel = activeTargetCode
    ? normalizeDisplayCode(activeTargetCode)
    : shareCode;

  return (
    <>
      <div className="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-[1.08fr_1fr]">
        {/* Left Card: Connection / QR & Share ID */}
        <Card className="w-full gap-0 bg-secondary-background py-0">
          <CardContent className="p-6">
            {(status === "waiting" || status === "request") && (
              <QrPanel shareCode={shareCode} onJoinCode={handleJoinCode} />
            )}

            {status === "connecting" && (
              <div className="flex flex-col items-center justify-center gap-4 py-10 text-center">
                <Loader2 className="h-10 w-10 animate-spin" />
                {activeTargetCode ? (
                  <div className="space-y-1.5">
                    <h2 className="text-xl font-heading">
                      {channelReady
                        ? "Waiting for approval..."
                        : `Connecting to ${normalizeDisplayCode(activeTargetCode)}...`}
                    </h2>
                    <p className="text-sm text-foreground/75">
                      {channelReady
                        ? 'Look at the other device and tap "Accept" in the popup to start sharing files.'
                        : "Reaching the other device across the network..."}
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
                  ⏳ Establishing peer-to-peer connection...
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
              <div className="flex flex-col gap-4">
                <div className="rounded-base border-2 border-border bg-secondary-background px-4 py-3 shadow-shadow">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground/55">
                    Active session ID
                  </p>
                  <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-[0.22em] text-foreground">
                    {activeSessionLabel ?? "ACTIVE"}
                  </p>
                </div>

                <div className="w-full rounded-base border-2 border-border bg-main px-4 py-3.5 text-center text-sm font-heading text-main-foreground">
                  ✓ Connected — drop or select files on the right to send
                </div>

                <Button
                  type="button"
                  variant="neutral"
                  size="lg"
                  className="h-11 w-full"
                  onClick={disconnect}
                >
                  <Unplug className="h-4 w-4" />
                  Disconnect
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
            <DialogTitle>Accept incoming connection?</DialogTitle>
            <DialogDescription>
              Another device scanned your QR code or entered your Share ID (
              <strong className="font-mono">{shareCode}</strong>). Tap{" "}
              <strong>Accept</strong> to start sharing files.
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
              Accept
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
