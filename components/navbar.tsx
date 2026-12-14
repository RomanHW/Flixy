"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bookmark, Clapperboard, Crown, Film, KeyRound, LoaderCircle, LogIn, Radio, Search, Tv, UserRound, Users, X } from "lucide-react";
import { useAppStore } from "@/components/app-providers";
import { imageUrl, mediaTitle, mediaYear, searchMulti, type Media } from "@/lib/tmdb";

const links = [
  { label: "Home", href: "/", icon: Clapperboard },
  { label: "Movies", href: "/browse?type=movie", icon: Film },
  { label: "TV Shows", href: "/browse?type=tv", icon: Tv },
  { label: "Anime", href: "/browse?type=anime", icon: Clapperboard },
];

export function Navbar() {
  const router = useRouter();
  const { activeProfile, user, openAuthDialog, openProfileSwitcher, openTmdbSettings } = useAppStore();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Media[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [roomCode, setRoomCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) { setResults([]); setSearching(false); return; }
    let active = true;
    setSearching(true);
    setResults([]);
    const timer = window.setTimeout(() => {
      searchMulti(trimmed).then((response) => {
        if (active) setResults(response.results.filter((item) => item.media_type !== "person").slice(0, 6));
      }).catch((error: unknown) => {
        if (active) {
          console.error("Search failed.", error);
          setResults([]);
        }
      }).finally(() => { if (active) setSearching(false); });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
      if (!profileRef.current?.contains(event.target as Node)) setProfileMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const resultType = (item: Media) => item.media_type === "tv" ? "tv" : "movie";

  async function quickJoin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (code.length !== 6) {
      setJoinError("Enter the six-character room code.");
      return;
    }
    setJoining(true);
    setJoinError("");
    let PeerConstructor: typeof import("peerjs").default;
    try {
      PeerConstructor = (await import("peerjs")).default;
    } catch (error) {
      console.error("Could not load Watch Party support.", error);
      setJoining(false);
      setJoinError("Watch Party support could not be loaded.");
      return;
    }
    const peer = new PeerConstructor();
    let timer = window.setTimeout(() => {
      setJoining(false);
      setJoinError("No host answered. Check the code and try again.");
      peer.destroy();
    }, 12000);
    peer.on("open", () => {
      const connection = peer.connect(`flixy-${code}`, { reliable: true });
      connection.on("open", () => connection.send({
        type: "join",
        member: { name: activeProfile?.name || "Guest", avatar: activeProfile?.avatar || 0, avatarUrl: activeProfile?.avatarUrl, host: false },
      }));
      connection.on("data", (message: unknown) => {
        if (!message || typeof message !== "object" || !("type" in message) || message.type !== "room-state") return;
        const room = message as { mediaId?: unknown; mediaType?: unknown };
        if (typeof room.mediaId !== "number" || (room.mediaType !== "movie" && room.mediaType !== "tv")) return;
        window.clearTimeout(timer);
        peer.destroy();
        setJoining(false);
        setJoinOpen(false);
        setRoomCode("");
        router.push(`/watch/${room.mediaType}/${room.mediaId}?party=${code}`);
      });
      connection.on("error", (error) => {
        console.error("Could not join this Watch Party.", error);
        window.clearTimeout(timer);
        setJoining(false);
        setJoinError("Could not join this room. Try again.");
        peer.destroy();
      });
    });
    peer.on("error", (error) => {
      console.error("Watch Party lookup failed.", error);
      window.clearTimeout(timer);
      setJoining(false);
      setJoinError("Could not connect to the room service.");
      peer.destroy();
    });
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 md:px-8 md:pt-5">
      <div className="glass mx-auto flex max-w-[1500px] items-center justify-between rounded-2xl px-3 py-2.5 shadow-2xl shadow-black/30 md:px-5">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="Flixy home">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-500 text-white shadow-lg shadow-violet-950/60"><span className="ml-0.5 text-lg">▶</span></span>
          <span className="text-lg font-black tracking-[-.06em] text-white">flixy<span className="text-violet-400">.</span></span>
        </Link>
        <nav className="ml-6 hidden items-center gap-1 lg:flex">
          {links.map(({ label, href }) => <Link key={label} href={href} className="rounded-lg px-3 py-2 text-[13px] font-medium text-zinc-400 transition hover:bg-white/5 hover:text-white">{label}</Link>)}
          <Link href="/watchlist" className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium text-zinc-400 transition hover:bg-white/5 hover:text-white"><Bookmark size={14} /> Watchlist</Link>
        </nav>
        <div className="relative ml-auto w-full max-w-[310px] pl-3 md:ml-6" ref={ref}>
          <div className="flex items-center rounded-xl border border-white/[.08] bg-black/30 px-3 focus-within:border-violet-400/40">
            {searching ? <LoaderCircle className="animate-spin text-zinc-500" size={17} /> : <Search size={17} className="text-zinc-500" />}
            <input value={query} onFocus={() => setOpen(true)} onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
              placeholder="Search movies, shows..." className="h-10 min-w-0 flex-1 bg-transparent px-2.5 text-sm text-white outline-none placeholder:text-zinc-600" />
            {query && <button onClick={() => { setQuery(""); setResults([]); }} aria-label="Clear search" className="text-zinc-500 hover:text-white"><X size={15} /></button>}
          </div>
          {open && query.trim().length >= 2 && <div className="glass absolute right-0 top-12 w-[min(90vw,390px)] overflow-hidden rounded-2xl p-2 shadow-2xl">
            {results.length ? results.map((item) => <Link key={`${item.media_type}-${item.id}`} href={`/watch/${resultType(item)}/${item.id}`} onClick={() => { setOpen(false); setQuery(""); }}
              className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-white/[.07]">
              <div className="relative h-14 w-10 shrink-0 overflow-hidden rounded-md bg-zinc-800">
                {imageUrl(item.poster_path, "w92") && <Image src={imageUrl(item.poster_path, "w92")!} alt="" fill sizes="40px" className="object-cover" />}
              </div>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-white">{mediaTitle(item)}</span>
                <span className="mt-1 block text-xs text-zinc-400">{item.media_type === "tv" ? "TV series" : "Movie"} · {mediaYear(item)}</span></span>
              <span className="text-xs text-amber-300">★ {item.vote_average?.toFixed(1) || "—"}</span>
            </Link>) : !searching && <p className="px-3 py-5 text-center text-sm text-zinc-500">No titles found. Try another search.</p>}
          </div>}
        </div>
        <button onClick={() => setOpen(!open)} className="ml-2 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-zinc-400 lg:hidden" aria-label="Open search"><Search size={18} /></button>
        <button onClick={() => { setJoinError(""); setJoinOpen(true); }} aria-label="Join a Watch Party" title="Join a Watch Party"
          className="ml-1 grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/[.08] bg-white/[.04] text-zinc-300 transition hover:border-violet-300/30 hover:bg-violet-500/10 hover:text-white sm:w-auto sm:px-3">
          <Radio size={16} /><span className="ml-2 hidden text-xs font-medium sm:inline">Party</span>
        </button>
        <div ref={profileRef} className="relative ml-1 shrink-0">
          <button onClick={() => setProfileMenuOpen((current) => !current)} aria-label={activeProfile ? `Profile: ${activeProfile.name}` : "Choose profile"}
            className="grid h-10 w-10 place-items-center overflow-hidden rounded-xl border border-white/10 bg-white/[.04] text-white transition hover:border-violet-300/30 hover:bg-white/[.08]">
            {activeProfile ? activeProfile.avatarUrl
              ? <span className="h-full w-full bg-cover bg-center" style={{ backgroundImage: `url("${activeProfile.avatarUrl}")` }} />
              : <span className={`grid h-full w-full place-items-center bg-gradient-to-br ${["from-violet-500 to-indigo-700", "from-blue-500 to-cyan-700", "from-rose-500 to-pink-700", "from-amber-400 to-orange-700", "from-emerald-400 to-teal-700"][activeProfile.avatar] || "from-violet-500 to-indigo-700"} text-base`}>
                {["✦", "☾", "✿", "◆", "✧"][activeProfile.avatar] || "✦"}</span> : <UserRound size={17} />}
          </button>
          {profileMenuOpen && <div className="glass absolute right-0 top-12 w-56 overflow-hidden rounded-2xl p-2 shadow-2xl">
            <div className="flex items-center gap-2.5 px-2 py-2.5">
              <UserRound size={15} className="shrink-0 text-violet-200" />
              <span className="min-w-0"><span className="block truncate text-xs font-semibold text-white">{activeProfile?.name || "Choose a profile"}</span>
                <span className="block truncate text-[10px] text-zinc-500">{user?.email || "Local guest profile"}</span></span>
            </div>
            <button onClick={() => { setProfileMenuOpen(false); openProfileSwitcher("profiles"); }} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-xs text-zinc-300 transition hover:bg-white/[.06] hover:text-white"><Users size={15} /> Switch profile</button>
            <button onClick={() => { setProfileMenuOpen(false); openProfileSwitcher("manage"); }} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-xs text-zinc-300 transition hover:bg-white/[.06] hover:text-white"><Crown size={15} /> Manage profiles</button>
            <button onClick={() => { setProfileMenuOpen(false); openAuthDialog(); }} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-xs text-zinc-300 transition hover:bg-white/[.06] hover:text-white"><LogIn size={15} /> {user ? "Account & profile" : "Sign in / sync"}</button>
            <button onClick={() => { setProfileMenuOpen(false); openTmdbSettings(); }} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-xs text-zinc-300 transition hover:bg-white/[.06] hover:text-white"><KeyRound size={15} /> TMDB key override</button>
          </div>}
        </div>
      </div>
      <div className="mx-auto mt-2 flex max-w-[1500px] items-center gap-1 overflow-x-auto rounded-xl border border-white/[.07] bg-black/35 px-2 py-1 backdrop-blur-xl lg:hidden">
        {[...links, { label: "Watchlist", href: "/watchlist", icon: Bookmark }].map(({ label, href, icon: Icon }) =>
          <Link key={label} href={href} className="flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs text-zinc-300"><Icon size={13} />{label}</Link>)}
      </div>
      {joinOpen && <div className="fixed inset-0 z-[70] grid place-items-center bg-black/75 px-4 backdrop-blur-md">
        <form onSubmit={quickJoin} className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#111217] p-6 shadow-2xl shadow-black/60">
        <div className="mb-5 flex items-start justify-between"><div><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500/15 text-violet-200"><Radio size={18} /></span>
          <h2 className="mt-4 text-xl font-bold text-white">Join a Watch Party</h2><p className="mt-1 text-xs text-zinc-500">Enter the code shared by the host.</p></div>
          <button type="button" onClick={() => setJoinOpen(false)} aria-label="Close dialog" className="grid h-8 w-8 place-items-center rounded-lg text-zinc-500 hover:bg-white/[.06] hover:text-white"><X size={16} /></button></div>
        <label className="sr-only" htmlFor="party-code">Six-character room code</label>
        <input id="party-code" autoFocus autoComplete="off" maxLength={6} value={roomCode} onChange={(event) => setRoomCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          placeholder="ABC123" className="h-14 w-full rounded-xl border border-white/10 bg-black/30 text-center font-mono text-lg font-bold tracking-[.28em] text-white outline-none placeholder:text-zinc-700 focus:border-violet-400/50" />
        {joinError && <p role="alert" className="mt-3 text-xs text-red-300">{joinError}</p>}
        <button disabled={joining || roomCode.length !== 6} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-500 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:opacity-40">{joining ? <LoaderCircle size={16} className="animate-spin" /> : <Radio size={16} />}{joining ? "Connecting…" : "Join room"}</button>
        </form>
      </div>}
    </header>
  );
}
