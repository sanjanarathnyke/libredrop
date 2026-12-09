"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Ban,
  Loader2,
  LogOut,
  Send,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  useLobby,
  type LobbyEvent,
  type LobbyMember,
} from "@/hooks/use-lobby";
import { useSiteOrigin } from "@/hooks/use-site-origin";
import { copyText } from "@/lib/clipboard";
import { MAX_LOBBY_MEMBERS, MAX_LOBBY_TEXT_LENGTH } from "@/lib/lobby";
import { normalizeLobbyCode } from "@/lib/protocol";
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
import { CopyTextButton, LinkifiedText } from "@/components/linkified-text";

function MemberList({
  members,
  selfCode,
  canManage,
  mutedCodes,
  onKick,
  onBlock,
  onToggleMute,
  onSendTo,
}: {
  members: LobbyMember[];
  selfCode: string | null;
  canManage: boolean;
  mutedCodes: string[];
  onKick: (peerId: string) => void;
  onBlock: (peerId: string) => void;
  onToggleMute: (code: string) => void;
  onSendTo: (peerId: string, files: File[]) => void;
}) {
  return (
    <ul className="mt-3 space-y-2">
      {members.map((member) => {
        const isSelf = member.code === selfCode;
        const muted = mutedCodes.includes(member.code);
        return (
          <li
            key={member.code}
            className="flex items-center justify-between gap-2 rounded-base border-2 border-border bg-secondary-background px-3 py-2"
          >
            <span className="min-w-0 truncate text-sm">
              <span className="font-mono font-bold tracking-wider">
                {member.code}
              </span>
              <span className="text-foreground/60">@</span>
              <span className="font-heading">{member.name}</span>
            </span>

            <span className="flex shrink-0 items-center gap-1.5">
              {member.isHost && (
                <span className="rounded-full border-2 border-border bg-[#fbd24c] px-2.5 py-0.5 text-[11px] font-heading">
                  Host
                </span>
              )}
              {isSelf && (
                <span className="rounded-full border-2 border-border bg-main px-2.5 py-0.5 text-[11px] font-heading">
                  You
                </span>
              )}

              {!isSelf && member.peerId && (
                <label
                  title={`Send files to ${member.code}`}
                  className="flex size-7 cursor-pointer items-center justify-center rounded-base border-2 border-border bg-secondary-background shadow-[2px_2px_0px_0px_#000] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none"
                >
                  <Send className="size-3.5" />
                  <input
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(event) => {
                      const files = Array.from(event.target.files ?? []);
                      if (files.length > 0) onSendTo(member.peerId, files);
                      event.target.value = "";
                    }}
                  />
                </label>
              )}

              {!isSelf && (
                <button
                  type="button"
                  onClick={() => onToggleMute(member.code)}
                  title={
                    muted ? `Unmute ${member.code}` : `Mute ${member.code}`
                  }
                  aria-pressed={muted}
                  className={`flex size-7 items-center justify-center rounded-base border-2 border-border shadow-[2px_2px_0px_0px_#000] transition-all hover:translate-x-[1px] hover:translate-y-[1px] hover:shadow-none ${
                    muted
                      ? "bg-[#fbd24c] text-foreground"
                      : "bg-secondary-background"
                  }`}
                >
                  {muted ? (
                    <VolumeX className="size-3.5" />
                  ) : (
                    <Volume2 className="size-3.5" />
                  )}
                </button>
              )}

              {canManage && !isSelf && !member.isHost && (
                <button
                  type="button"
                  onClick={() => onBlock(member.peerId)}
                  title={`Block ${member.code} from rejoining`}
                  className="flex size-7 items-center justify-center rounded-base border-2 border-border bg-[#fbd24c] text-foreground"
                >
                  <Ban className="size-3.5" />
                </button>
              )}

              {canManage && !isSelf && !member.isHost && (
                <button
                  type="button"
                  onClick={() => onKick(member.peerId)}
                  title={`Remove ${member.code}`}
                  className="flex size-7 items-center justify-center rounded-base border-2 border-border bg-[#f56565] text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function ActivityFeed({
  events,
  mutedCodes,
}: {
  events: LobbyEvent[];
  mutedCodes: string[];
}) {
  const endRef = useRef<HTMLDivElement | null>(null);
  const visible = events.filter(
    (event) =>
      !(event.kind === "text" && mutedCodes.includes(event.code ?? ""))
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [visible.length]);

  return (
    <div className="max-h-64 space-y-2 overflow-y-auto rounded-base border-2 border-border bg-background/60 p-3">
      {visible.length === 0 ? (
        <p className="py-4 text-center text-xs text-foreground/55">
          Lobby activity appears here.
        </p>
      ) : (
        visible.map((event) =>
          event.kind === "text" ? (
            <div
              key={event.id}
              className="rounded-base border-2 border-border bg-secondary-background px-3 py-2"
            >
              <p className="text-[11px] font-semibold text-foreground/60">
                <span className="font-mono">{event.code}</span>@{event.name}
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">
                <LinkifiedText text={event.text ?? ""} />
              </p>
              <div className="mt-1">
                <CopyTextButton text={event.text ?? ""} />
              </div>
            </div>
          ) : (
            <p key={event.id} className="text-xs text-foreground/65">
              <span className="font-mono">{event.code}</span>@{event.name}{" "}
              {event.kind === "joined"
                ? "joined the lobby"
                : event.kind === "removed"
                  ? "was removed from the lobby"
                  : "left the lobby"}
            </p>
          )
        )
      )}
      <div ref={endRef} />
    </div>
  );
}

export function LobbyBox() {
  const searchParams = useSearchParams();
  const prefill = searchParams.get("id")?.trim() ?? "";
  const normalizedPrefill = prefill ? normalizeLobbyCode(prefill) : "";

  const {
    role,
    status,
    selfCode,
    lobbyCode,
    targetCode,
    myName,
    setMyName,
    members,
    pendingRequest,
    errorMessage,
    transfers,
    events,
    mutedCodes,
    joinLobby,
    allowJoin,
    declineJoin,
    kickMember,
    blockMember,
    toggleMute,
    sendFiles,
    sendFilesTo,
    sendText,
    clearCompletedTransfers,
    resetLobby,
    endLobby,
    leaveLobby,
  } = useLobby();

  const { siteUrl, isPublicOrigin } = useSiteOrigin();

  const [mode, setMode] = useState<"host" | "join">(
    normalizedPrefill ? "join" : "host"
  );
  const [joinCode, setJoinCode] = useState(normalizedPrefill);
  const [joinName, setJoinName] = useState("");
  const [draft, setDraft] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isEnding, setIsEnding] = useState(false);

  const inviteUrl =
    role === "host" && lobbyCode && siteUrl
      ? `${siteUrl}/lobby?id=${encodeURIComponent(lobbyCode)}`
      : "";

  const ownJoinCode =
    Boolean(selfCode) &&
    normalizeLobbyCode(joinCode) === normalizeLobbyCode(selfCode ?? "");

  const canShare =
    role === "host"
      ? members.some((member) => !member.isHost)
      : status === "connected";

  const otherCount = role === "host" ? members.filter((m) => !m.isHost).length : members.length;

  const handleCopyCode = async () => {
    if (!lobbyCode) return;
    if (await copyText(lobbyCode)) {
      setCopiedCode(true);
      toast.success("Lobby ID copied");
      setTimeout(() => setCopiedCode(false), 2000);
    } else {
      toast.error("Could not copy Lobby ID");
    }
  };

  const handleCopyLink = async () => {
    if (!inviteUrl) return;
    if (await copyText(inviteUrl)) {
      setCopiedLink(true);
      toast.success("Invite link copied — send it to devices joining your lobby");
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      toast.error("Could not copy invite link");
    }
  };

  const handleJoinSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (ownJoinCode) {
      toast.error("That is your own Lobby ID. Share it with others instead.");
      return;
    }
    joinLobby(joinCode, joinName);
  };

  const handleDropNote = (event: FormEvent) => {
    event.preventDefault();
    if (sendText(draft)) setDraft("");
  };

  const handleBackToHost = () => {
    resetLobby();
    setMode("host");
    setJoinCode("");
    setJoinName("");
  };

  const handleEndLobby = () => {
    if (isEnding) return;
    setIsEnding(true);
    endLobby();
    setTimeout(() => setIsEnding(false), 800);
  };

  return (
    <>
      <div className="grid w-full grid-cols-1 items-start gap-6 lg:grid-cols-[1.08fr_1fr]">
        {/* Left card: identity, join form, members */}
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
                    Host lobby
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
                    Join lobby
                  </button>
                </div>

                {mode === "host" ? (
                  <>
                    <div className="flex items-end justify-between gap-3 rounded-base border-2 border-border bg-secondary-background px-4 py-3 shadow-shadow">
                      <div className="min-w-0 flex-1 text-left">
                        <label
                          htmlFor="lobby-host-name"
                          className="block text-[11px] font-semibold uppercase tracking-wider text-foreground/55"
                        >
                          Your name
                        </label>
                        <input
                          id="lobby-host-name"
                          type="text"
                          value={myName}
                          onChange={(event) => setMyName(event.target.value)}
                          maxLength={20}
                          placeholder="Host"
                          className="mt-0.5 w-full bg-transparent font-heading text-lg font-bold text-foreground placeholder:text-foreground/25 focus:outline-none"
                        />
                      </div>
                      <span className="shrink-0 rounded-full border-2 border-border bg-[#fbd24c] px-2.5 py-0.5 text-[11px] font-heading">
                        Host
                      </span>
                    </div>

                    <div className="flex w-full items-center justify-between gap-3 rounded-base border-2 border-border bg-secondary-background px-4 py-3 shadow-shadow">
                      <div className="text-left">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground/55">
                          Lobby ID
                        </p>
                        <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-[0.22em] text-foreground">
                          {lobbyCode ?? "······"}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!lobbyCode}
                        onClick={handleCopyCode}
                        className="shrink-0 rounded-base border-2 border-border bg-secondary-background px-3.5 py-2 text-xs font-heading text-foreground shadow-[3px_3px_0px_0px_#000] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none disabled:pointer-events-none disabled:opacity-50"
                      >
                        {copiedCode ? "Copied" : "Copy ID"}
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
                        onClick={handleCopyLink}
                      >
                        {copiedLink ? "Copied invite link" : "Copy invite link"}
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
                          Members ({members.length}/{MAX_LOBBY_MEMBERS + 1})
                        </span>
                        {otherCount > 0 && (
                          <button
                            type="button"
                            disabled={isEnding}
                            onClick={handleEndLobby}
                            className="inline-flex items-center gap-1 text-xs font-heading text-red-600 underline underline-offset-2 disabled:opacity-60"
                          >
                            {isEnding ? (
                              <>
                                <Loader2 className="size-3 animate-spin" />
                                Ending...
                              </>
                            ) : (
                              "End lobby"
                            )}
                          </button>
                        )}
                      </div>

                      <MemberList
                        members={members}
                        selfCode={selfCode}
                        canManage
                        mutedCodes={mutedCodes}
                        onKick={kickMember}
                        onBlock={blockMember}
                        onToggleMute={toggleMute}
                        onSendTo={(peerId, files) => sendFilesTo(peerId, files)}
                      />
                    </div>

                    <div className="w-full rounded-base border-2 border-border bg-[#fbd24c] px-4 py-3 text-center text-sm font-heading text-foreground">
                      {otherCount > 0
                        ? `Ready — ${otherCount} ${otherCount === 1 ? "member" : "members"} in the lobby`
                        : "Waiting for members to join the lobby..."}
                    </div>
                  </>
                ) : (
                  <form
                    onSubmit={handleJoinSubmit}
                    className="flex w-full flex-col gap-3.5 pt-1"
                  >
                    <div className="flex flex-col gap-1 rounded-base border-2 border-border bg-secondary-background px-4 py-3 shadow-shadow">
                      <label
                        htmlFor="lobby-join-name"
                        className="text-[11px] font-semibold uppercase tracking-wider text-foreground/55"
                      >
                        Your name
                      </label>
                      <input
                        id="lobby-join-name"
                        type="text"
                        value={joinName}
                        onChange={(event) => setJoinName(event.target.value)}
                        maxLength={20}
                        autoComplete="off"
                        placeholder="dean"
                        className="w-full bg-transparent font-heading text-lg font-bold text-foreground placeholder:text-foreground/25 focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-3 rounded-base border-2 border-border bg-secondary-background px-4 py-3 shadow-shadow">
                      <div className="min-w-0 flex-1 text-left">
                        <label
                          htmlFor="lobby-join-code"
                          className="block text-[11px] font-semibold uppercase tracking-wider text-foreground/55"
                        >
                          Host&apos;s Lobby ID
                        </label>
                        <input
                          id="lobby-join-code"
                          type="text"
                          value={joinCode}
                          onChange={(event) =>
                            setJoinCode(event.target.value.toUpperCase())
                          }
                          placeholder="9KM2PQ"
                          autoCapitalize="characters"
                          autoCorrect="off"
                          spellCheck={false}
                          className="mt-0.5 w-full bg-transparent font-mono text-2xl font-extrabold tracking-[0.22em] text-foreground placeholder:text-foreground/25 focus:outline-none"
                        />
                      </div>
                    </div>

                    {ownJoinCode && (
                      <p className="text-xs font-heading text-red-600">
                        That is your own Lobby ID — share it instead of joining.
                      </p>
                    )}

                    <Button
                      type="submit"
                      size="lg"
                      className="h-12 w-full text-base font-heading"
                      disabled={!joinCode.trim() || !joinName.trim() || ownJoinCode}
                    >
                      Join lobby
                    </Button>
                    <p className="text-center text-xs text-foreground/60">
                      The host must allow your request before you can share files.
                    </p>
                  </form>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-4 py-6 text-center">
                {status === "connecting" && (
                  <>
                    <Loader2 className="size-10 animate-spin" />
                    <div className="space-y-1">
                      <h2 className="text-xl font-heading">
                        Joining lobby {targetCode}...
                      </h2>
                      <p className="text-sm text-foreground/75">
                        Waiting for the host to allow you.
                      </p>
                    </div>
                  </>
                )}

                {status === "connected" && (
                  <>
                    <span className="flex size-12 items-center justify-center rounded-base border-2 border-border bg-main text-main-foreground shadow-shadow">
                      <Users className="size-6" />
                    </span>
                    <div className="space-y-1">
                      <h2 className="text-xl font-heading">
                        Lobby {targetCode}
                      </h2>
                      <p className="text-sm text-foreground/75">
                        You are {selfCode}@{myName}. Share files with everyone,
                        or drop a note below.
                      </p>
                    </div>

                    <div className="w-full rounded-base border-2 border-border bg-background/60 p-4 text-left">
                      <span className="flex items-center gap-2 text-sm font-heading">
                        <Users className="size-4" />
                        Members ({members.length}/{MAX_LOBBY_MEMBERS + 1})
                      </span>
                      <MemberList
                        members={members}
                        selfCode={selfCode}
                        canManage={false}
                        mutedCodes={mutedCodes}
                        onKick={() => {}}
                        onBlock={() => {}}
                        onToggleMute={toggleMute}
                        onSendTo={(peerId, files) => sendFilesTo(peerId, files)}
                      />
                    </div>

                    <Button
                      variant="neutral"
                      className="w-full"
                      onClick={leaveLobby}
                    >
                      <LogOut className="size-4" />
                      Leave lobby
                    </Button>
                  </>
                )}

                {(status === "disconnected" || status === "error") && (
                  <div className="flex w-full flex-col items-center gap-4">
                    <div className="space-y-1">
                      <h2 className="text-xl font-heading">
                        {errorMessage?.toLowerCase().includes("removed")
                          ? "Removed from the lobby"
                          : status === "error"
                            ? "Could not join the lobby"
                            : "Lobby ended"}
                      </h2>
                      <p className="text-sm text-foreground/75">
                        {errorMessage || "The lobby is no longer available."}
                      </p>
                    </div>
                    <Button
                      className="w-full"
                      onClick={handleBackToHost}
                    >
                      <ArrowLeft className="size-4" />
                      Back
                    </Button>
                  </div>
                )}

                {status === "idle" && (
                  <div className="space-y-1">
                    <h2 className="text-xl font-heading">Starting lobby...</h2>
                    <p className="text-sm text-foreground/75">
                      Connecting to the signaling server.
                    </p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right card: files, activity, transfers */}
        <Card className="w-full gap-0 bg-secondary-background py-0">
          <CardContent className="space-y-5 p-6">
            <h2 className="text-xl font-heading text-foreground">
              {role === "host" ? "Send to everyone" : "Share with the lobby"}
            </h2>

            <DropZone onFilesSelected={sendFiles} connected={canShare} />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-heading text-foreground">
                  Activity
                </h3>
                <span className="text-[11px] font-heading text-foreground/50">
                  Clears when the lobby closes
                </span>
              </div>
              <ActivityFeed events={events} mutedCodes={mutedCodes} />

              <form onSubmit={handleDropNote} className="flex gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  maxLength={MAX_LOBBY_TEXT_LENGTH}
                  disabled={!canShare}
                  placeholder={
                    canShare ? "Drop a note or link..." : "Join the lobby to chat"
                  }
                  aria-label="Drop a note in the lobby"
                  className="min-w-0 flex-1 rounded-base border-2 border-border bg-secondary-background px-3 py-2 text-sm text-foreground placeholder:text-foreground/40 focus:outline-none disabled:opacity-60"
                />
                <Button
                  type="submit"
                  disabled={!canShare || !draft.trim()}
                  className="h-auto px-4"
                >
                  <Send className="size-4" />
                  Drop
                </Button>
              </form>
            </div>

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
            declineJoin(pendingRequest.peerId);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pendingRequest
                ? `${pendingRequest.code}@${pendingRequest.name} wants to join?`
                : "Join request"}
            </DialogTitle>
            <DialogDescription>
              Approve this device to add it to the lobby. Members can send files
              and notes to everyone in the lobby.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="neutral"
              size="lg"
              onClick={() =>
                pendingRequest && declineJoin(pendingRequest.peerId)
              }
            >
              Decline
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={() => pendingRequest && allowJoin(pendingRequest.peerId)}
            >
              Allow
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
