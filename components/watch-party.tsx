"use client";

import Peer, { type DataConnection } from "peerjs";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Crown, Link2, MessageCircle, Radio, RefreshCw, Send, Users, X } from "lucide-react";
import { useAppStore } from "@/components/app-providers";
import type { MediaType } from "@/lib/tmdb";

export interface PartyMember {
  id: string;
  name: string;
  avatar: number;
  avatarUrl?: string;
  host?: boolean;
}

export interface PartyActivity {
  id: string;
  type: "chat" | "reaction";
  text: string;
  name: string;
  avatar: number;
  avatarUrl?: string;
  createdAt: number;
}

export interface PlaybackCommand {
  action: "play" | "pause" | "seek" | "source" | "episode";
  time?: number;
  source?: number;
  season?: number;
  episode?: number | null;
  sentAt: number;
}

type PartyPacket =
  | { type: "join"; member: Omit<PartyMember, "id"> }
  | { type: "room-state"; members: PartyMember[]; playback: PlaybackCommand | null; mediaId: number; mediaType: MediaType }
  | { type: "roster"; members: PartyMember[] }
  | { type: "command"; command: PlaybackCommand }
  | { type: "activity"; activity: PartyActivity }
  | { type: "sync-request" };

interface PartyContextValue {
  isHost: boolean;
  isActive: boolean;
  roomCode: string;
  status: string;
  members: PartyMember[];
  activity: PartyActivity[];
  lastCommand: PlaybackCommand | null;
  lastReaction: PartyActivity | null;
  startParty: () => void;
  joinParty: (code: string) => void;
  leaveParty: () => void;
  sendCommand: (command: Omit<PlaybackCommand, "sentAt">) => void;
  requestSync: () => void;
  sendChat: (text: string) => void;
  sendReaction: (emoji: string) => void;
}

const PartyContext = createContext<PartyContextValue | null>(null);
const ROOM_PREFIX = "flixy-";
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

function isPacket(value: unknown): value is PartyPacket {
  return !!value && typeof value === "object" && "type" in value && typeof value.type === "string";
}

export function WatchPartyProvider({ children, mediaId, mediaType }: {
  children: React.ReactNode;
  mediaId: number;
  mediaType: MediaType;
}) {
  const { activeProfile, hydrated } = useAppStore();
  const peerRef = useRef<Peer | null>(null);
  const connectionsRef = useRef<Map<string, DataConnection>>(new Map());
  const hostMembersRef = useRef<PartyMember[]>([]);
  const guestConnectionRef = useRef<DataConnection | null>(null);
  const connectionTimeoutRef = useRef<number | null>(null);
  const playbackRef = useRef<PlaybackCommand | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [roomCode, setRoomCode] = useState("");
  const [status, setStatus] = useState("");
  const [members, setMembers] = useState<PartyMember[]>([]);
  const [activity, setActivity] = useState<PartyActivity[]>([]);
  const [lastCommand, setLastCommand] = useState<PlaybackCommand | null>(null);
  const [lastReaction, setLastReaction] = useState<PartyActivity | null>(null);

  const currentMember = useCallback((host = false): Omit<PartyMember, "id"> => ({
    name: activeProfile?.name || "Guest",
    avatar: activeProfile?.avatar || 0,
    avatarUrl: activeProfile?.avatarUrl,
    host,
  }), [activeProfile]);

  const sendToRoom = useCallback((packet: PartyPacket, except?: string) => {
    connectionsRef.current.forEach((connection, id) => {
      if (id !== except && connection.open) connection.send(packet);
    });
  }, []);

  const buildRoomState = useCallback((): PartyPacket => ({
    type: "room-state",
    members: hostMembersRef.current,
    playback: playbackRef.current,
    mediaId,
    mediaType,
  }), [mediaId, mediaType]);

  const finishActivity = useCallback((item: PartyActivity, except?: string) => {
    setActivity((current) => [...current.slice(-79), item]);
    if (item.type === "reaction") setLastReaction(item);
    sendToRoom({ type: "activity", activity: item }, except);
  }, [sendToRoom]);

  const handleHostPacket = useCallback((data: unknown, connection: DataConnection) => {
    if (!isPacket(data)) return;
    if (data.type === "join") {
      const joining: PartyMember = { id: connection.peer, ...data.member };
      hostMembersRef.current = [...hostMembersRef.current.filter((member) => member.id !== joining.id), joining];
      setMembers(hostMembersRef.current);
      connection.send(buildRoomState());
      sendToRoom({ type: "roster", members: hostMembersRef.current }, connection.peer);
      return;
    }
    if (data.type === "sync-request") {
      connection.send(buildRoomState());
      return;
    }
    if (data.type === "activity") {
      finishActivity(data.activity, connection.peer);
    }
  }, [buildRoomState, finishActivity, sendToRoom]);

  const hostParty = useCallback((code = randomCode()) => {
    if (connectionTimeoutRef.current !== null) window.clearTimeout(connectionTimeoutRef.current);
    if (peerRef.current) peerRef.current.destroy();
    connectionsRef.current.clear();
    const hostMember: PartyMember = { id: "host", ...currentMember(true) };
    hostMembersRef.current = [hostMember];
    setMembers([hostMember]);
    setActivity([]);
    setLastCommand(null);
    setLastReaction(null);
    playbackRef.current = null;
    setStatus("Connecting to the room service…");
    const peer = new Peer(`${ROOM_PREFIX}${code}`);
    peerRef.current = peer;
    connectionTimeoutRef.current = window.setTimeout(() => {
      if (peerRef.current !== peer) return;
      setStatus("Could not connect to the room service. Check your connection.");
      peer.destroy();
      peerRef.current = null;
    }, 12000);
    peer.on("open", () => {
      if (connectionTimeoutRef.current !== null) window.clearTimeout(connectionTimeoutRef.current);
      connectionTimeoutRef.current = null;
      setIsHost(true);
      setRoomCode(code);
      setStatus("You’re hosting");
      const url = new URL(window.location.href);
      url.searchParams.set("party", code);
      window.history.replaceState(null, "", url.toString());
    });
    peer.on("connection", (connection) => {
      connectionsRef.current.set(connection.peer, connection);
      connection.on("data", (data) => handleHostPacket(data, connection));
      connection.on("close", () => {
        connectionsRef.current.delete(connection.peer);
        hostMembersRef.current = hostMembersRef.current.filter((member) => member.id !== connection.peer);
        setMembers(hostMembersRef.current);
        sendToRoom({ type: "roster", members: hostMembersRef.current });
      });
    });
    peer.on("error", (error) => {
      if (connectionTimeoutRef.current !== null) window.clearTimeout(connectionTimeoutRef.current);
      connectionTimeoutRef.current = null;
      console.error("Watch Party connection failed.", error);
      setStatus(error.type === "peer-unavailable" ? "This room code is already in use. Try hosting again." : "Could not connect to the room service. Check your connection.");
      peer.destroy();
      if (peerRef.current === peer) peerRef.current = null;
    });
  }, [currentMember, handleHostPacket, sendToRoom]);

  const joinParty = useCallback((requestedCode: string) => {
    const code = requestedCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (code.length !== 6) {
      setStatus("Enter a six-character room code.");
      return;
    }
    if (connectionTimeoutRef.current !== null) window.clearTimeout(connectionTimeoutRef.current);
    if (peerRef.current) peerRef.current.destroy();
    connectionsRef.current.clear();
    setIsHost(false);
    setRoomCode(code);
    setStatus("Joining room…");
    setActivity([]);
    const peer = new Peer();
    peerRef.current = peer;
    peer.on("open", () => {
      const connection = peer.connect(`${ROOM_PREFIX}${code}`, { reliable: true });
      guestConnectionRef.current = connection;
      connectionTimeoutRef.current = window.setTimeout(() => {
        if (peerRef.current !== peer || connection.open) return;
        setStatus("The room isn’t responding. Check the code or network and try again.");
        peer.destroy();
        peerRef.current = null;
      }, 12000);
      connection.on("open", () => {
        if (connectionTimeoutRef.current !== null) window.clearTimeout(connectionTimeoutRef.current);
        connectionTimeoutRef.current = null;
        setStatus("Connected to the room");
        connection.send({ type: "join", member: currentMember(false) } satisfies PartyPacket);
      });
      connection.on("data", (data) => {
        if (!isPacket(data)) return;
        if (data.type === "room-state") {
          setMembers(data.members);
          if (data.playback) {
            playbackRef.current = data.playback;
            setLastCommand(data.playback);
          }
        } else if (data.type === "roster") {
          setMembers(data.members);
        } else if (data.type === "command") {
          playbackRef.current = data.command;
          setLastCommand(data.command);
        } else if (data.type === "activity") {
          setActivity((current) => [...current.slice(-79), data.activity]);
          if (data.activity.type === "reaction") setLastReaction(data.activity);
        }
      });
      connection.on("close", () => {
        if (connectionTimeoutRef.current !== null) window.clearTimeout(connectionTimeoutRef.current);
        connectionTimeoutRef.current = null;
        setStatus("The host disconnected.");
      });
      connection.on("error", (error) => {
        if (connectionTimeoutRef.current !== null) window.clearTimeout(connectionTimeoutRef.current);
        connectionTimeoutRef.current = null;
        console.error("Could not join this Watch Party.", error);
        setStatus("Could not join. Check the code and try again.");
      });
    });
    peer.on("error", (error) => {
      if (connectionTimeoutRef.current !== null) window.clearTimeout(connectionTimeoutRef.current);
      connectionTimeoutRef.current = null;
      console.error("Watch Party connection failed.", error);
      setStatus(error.type === "peer-unavailable" ? "No host is using this room code." : "Could not connect to the room service. Check your connection.");
      peer.destroy();
      if (peerRef.current === peer) peerRef.current = null;
    });
  }, [currentMember]);

  const startParty = useCallback(() => hostParty(), [hostParty]);

  const leaveParty = useCallback(() => {
    if (connectionTimeoutRef.current !== null) window.clearTimeout(connectionTimeoutRef.current);
    connectionTimeoutRef.current = null;
    peerRef.current?.destroy();
    peerRef.current = null;
    guestConnectionRef.current = null;
    connectionsRef.current.clear();
    hostMembersRef.current = [];
    playbackRef.current = null;
    setIsHost(false);
    setRoomCode("");
    setStatus("");
    setMembers([]);
    setActivity([]);
    setLastCommand(null);
    setLastReaction(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("party");
    window.history.replaceState(null, "", url.toString());
  }, []);

  const sendCommand = useCallback((command: Omit<PlaybackCommand, "sentAt">) => {
    if (!isHost) return;
    const packet: PartyPacket = { type: "command", command: { ...command, sentAt: Date.now() } };
    playbackRef.current = packet.command;
    setLastCommand(packet.command);
    sendToRoom(packet);
  }, [isHost, sendToRoom]);

  const requestSync = useCallback(() => {
    if (isHost) return;
    guestConnectionRef.current?.send({ type: "sync-request" } satisfies PartyPacket);
  }, [isHost]);

  const sendActivity = useCallback((type: PartyActivity["type"], text: string) => {
    const item: PartyActivity = {
      id: crypto.randomUUID(),
      type,
      text,
      name: activeProfile?.name || "Guest",
      avatar: activeProfile?.avatar || 0,
      avatarUrl: activeProfile?.avatarUrl,
      createdAt: Date.now(),
    };
    if (isHost) finishActivity(item);
    else guestConnectionRef.current?.send({ type: "activity", activity: item } satisfies PartyPacket);
  }, [activeProfile, finishActivity, isHost]);

  const sendChat = useCallback((text: string) => {
    const message = text.trim().slice(0, 280);
    if (message) sendActivity("chat", message);
  }, [sendActivity]);

  const sendReaction = useCallback((emoji: string) => sendActivity("reaction", emoji), [sendActivity]);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("party");
    if (hydrated && activeProfile && code && !peerRef.current) joinParty(code);
  }, [activeProfile, hydrated, joinParty]);

  useEffect(() => () => {
    if (connectionTimeoutRef.current !== null) window.clearTimeout(connectionTimeoutRef.current);
    peerRef.current?.destroy();
    connectionsRef.current.clear();
  }, []);

  const value = useMemo(() => ({
    isHost, isActive: !!roomCode, roomCode, status, members, activity, lastCommand, lastReaction,
    startParty, joinParty, leaveParty, sendCommand, requestSync, sendChat, sendReaction,
  }), [isHost, roomCode, status, members, activity, lastCommand, lastReaction, startParty, joinParty, leaveParty, sendCommand, requestSync, sendChat, sendReaction]);

  return <PartyContext.Provider value={value}>{children}</PartyContext.Provider>;
}

export function useWatchParty() {
  const context = useContext(PartyContext);
  if (!context) throw new Error("useWatchParty must be used within WatchPartyProvider.");
  return context;
}

const avatarGradients = ["from-violet-500 to-indigo-700", "from-blue-500 to-cyan-700", "from-rose-500 to-pink-700", "from-amber-400 to-orange-700", "from-emerald-400 to-teal-700"];
const avatarIcons = ["✦", "☾", "✿", "◆", "✧"];

function MemberAvatar({ member }: { member: PartyMember | PartyActivity }) {
  const index = member.avatar % avatarGradients.length;
  return <span className={`grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full ${member.avatarUrl ? "bg-cover bg-center" : `bg-gradient-to-br ${avatarGradients[index]}`} text-xs text-white`}
    style={member.avatarUrl ? { backgroundImage: `url("${member.avatarUrl}")` } : undefined}>
    {!member.avatarUrl && avatarIcons[index]}
  </span>;
}

export function WatchPartyPanel() {
  const { isHost, isActive, roomCode, status, members, activity, requestSync, sendChat, sendReaction, leaveParty } = useWatchParty();
  const { activeProfile } = useAppStore();
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);
  const feedEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [activity]);

  const copyRoom = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?party=${roomCode}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      console.error("Could not copy the Watch Party link.", error);
      setCopied(false);
    }
  };

  function submitChat(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sendChat(draft);
    setDraft("");
  }

  if (!isActive) return null;

  return <aside className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111217] lg:sticky lg:top-28 lg:h-[min(74vh,720px)]">
    <div className="flex items-center justify-between border-b border-white/[.08] px-4 py-4">
      <div className="flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-500/15 text-violet-200"><Radio size={17} /></span>
        <div><h2 className="text-sm font-bold text-white">Watch Party</h2><p className="text-[11px] text-zinc-500">{status || (isHost ? "You’re hosting" : "In the room")}</p></div>
      </div>
      <button onClick={leaveParty} aria-label="Leave Watch Party" className="grid h-8 w-8 place-items-center rounded-lg text-zinc-500 hover:bg-white/[.06] hover:text-white"><X size={16} /></button>
    </div>
    <div className="border-b border-white/[.08] px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <div><p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Room code</p><p className="mt-1 font-mono text-lg font-bold tracking-[.2em] text-white">{roomCode}</p></div>
        <button onClick={() => void copyRoom()} className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/[.06] hover:text-white"><Link2 size={13} />{copied ? "Copied" : "Copy invite"}</button>
      </div>
    </div>
    <div className="border-b border-white/[.08] px-4 py-3">
      <div className="mb-3 flex items-center justify-between"><h3 className="flex items-center gap-2 text-xs font-semibold text-zinc-300"><Users size={14} /> Watching ({members.length || 1})</h3>
        {!isHost && <button onClick={requestSync} className="flex items-center gap-1.5 text-[11px] text-violet-200 hover:text-white"><RefreshCw size={12} /> Sync now</button>}
      </div>
      <div className="flex flex-wrap gap-2">
        {(members.length ? members : [{ id: "self", name: activeProfile?.name || "Guest", avatar: activeProfile?.avatar || 0, host: isHost }]).map((member) => <span key={member.id} title={member.name} className="relative">
          <MemberAvatar member={member} />
          {member.host && <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full border border-[#111217] bg-amber-400 text-black"><Crown size={9} fill="currentColor" /></span>}
        </span>)}
      </div>
    </div>
    <div className="flex min-h-0 flex-1 flex-col px-4 py-3">
      <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold text-zinc-300"><MessageCircle size={14} /> Party chat</h3>
      <div className="hide-scrollbar min-h-24 flex-1 space-y-3 overflow-y-auto">
        {activity.filter((item) => item.type === "chat").length === 0 && <p className="py-6 text-center text-xs text-zinc-600">Say hi while everyone gets settled.</p>}
        {activity.filter((item) => item.type === "chat").map((item) => <div key={item.id} className="flex items-start gap-2.5">
          <MemberAvatar member={item} />
          <div className="min-w-0"><p className="text-[10px] font-semibold text-zinc-500">{item.name}</p><p className="break-words text-xs leading-5 text-zinc-200">{item.text}</p></div>
        </div>)}
        <div ref={feedEndRef} />
      </div>
      <div className="mt-3 flex items-center gap-1.5">
        {["❤️", "😂", "🔥", "👏", "🍿"].map((emoji) => <button key={emoji} onClick={() => sendReaction(emoji)} aria-label={`React ${emoji}`} className="grid h-8 flex-1 place-items-center rounded-lg text-base transition hover:bg-white/[.07] hover:scale-110">{emoji}</button>)}
      </div>
      <form onSubmit={submitChat} className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3">
        <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={280} placeholder="Message the room…" aria-label="Party chat message" className="h-11 min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-zinc-600" />
        <button disabled={!draft.trim()} aria-label="Send message" className="grid h-8 w-8 place-items-center rounded-lg text-violet-200 transition hover:bg-violet-500 hover:text-white disabled:opacity-30"><Send size={14} /></button>
      </form>
    </div>
  </aside>;
}

export function WatchPartyStage({ children }: { children: React.ReactNode }) {
  const { isActive } = useWatchParty();
  return <div className={`grid items-start gap-4 ${isActive ? "lg:grid-cols-[minmax(0,1fr)_320px]" : "grid-cols-1"}`}>
    {children}
    <WatchPartyPanel />
  </div>;
}
