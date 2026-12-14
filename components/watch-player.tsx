"use client";

import Hls from "hls.js";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Maximize, Moon, Play, Radio, SkipForward } from "lucide-react";
import type { Media, MediaType } from "@/lib/tmdb";
import { useAppStore } from "@/components/app-providers";
import { useWatchParty } from "@/components/watch-party";
import { useWatchProgress } from "@/hooks/use-watch-progress";

interface PlayerSource {
  label: string;
  url: string;
  kind: "trailer" | "stream";
}

interface YouTubePlayer {
  getCurrentTime: () => number;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  destroy: () => void;
}

interface YouTubeApi {
  Player: new (element: HTMLElement, options: {
    host: string;
    videoId: string;
    playerVars: Record<string, number | string>;
    events: {
      onReady: (event: { target: YouTubePlayer }) => void;
      onStateChange: (event: { data: number; target: YouTubePlayer }) => void;
    };
  }) => YouTubePlayer;
}

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
    __flixyYouTubeApiPromise?: Promise<YouTubeApi>;
  }
}

function loadYouTubeApi() {
  if (window.YT) return Promise.resolve(window.YT);
  if (window.__flixyYouTubeApiPromise) return window.__flixyYouTubeApiPromise;
  window.__flixyYouTubeApiPromise = new Promise((resolve, reject) => {
    const previousReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previousReady?.();
      if (window.YT) resolve(window.YT);
      else reject(new Error("YouTube player API did not initialize."));
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => reject(new Error("YouTube player API could not be loaded."));
    document.head.appendChild(script);
  });
  return window.__flixyYouTubeApiPromise;
}

export function WatchPlayer({ media, type, trailerKey, cinema, onCinemaChange, season = 1, episode, onEpisodeChange, onNextEpisode, resumeSeconds = 0 }: {
  media: Media;
  type: MediaType;
  trailerKey?: string;
  cinema: boolean;
  onCinemaChange: (value: boolean) => void;
  season?: number;
  episode?: number | null;
  onEpisodeChange?: (season: number, episode: number | null) => void;
  onNextEpisode?: () => boolean;
  resumeSeconds?: number;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const youtubeContainerRef = useRef<HTMLDivElement>(null);
  const youtubePlayerRef = useRef<YouTubePlayer | null>(null);
  const [selected, setSelected] = useState(0);
  const [streamError, setStreamError] = useState("");
  const [youtubeReady, setYoutubeReady] = useState(false);
  const resumeApplied = useRef(false);
  const autoplayNextRef = useRef(false);
  const { autoNext, setAutoNext } = useAppStore();
  const { onTimeUpdate, flush: flushProgress } = useWatchProgress(media, type, season, episode, videoRef);
  const party = useWatchParty();
  const sources = useMemo<PlayerSource[]>(() => {
    const streamUrls = (process.env.NEXT_PUBLIC_STREAM_URLS || "").split(",").map((url) => url.trim()).filter(Boolean);
    const streamValues = { id: String(media.id) };
    return [
      ...(trailerKey ? [{ label: "Official trailer", url: trailerKey, kind: "trailer" as const }] : []),
      ...streamUrls.map((url, index) => ({
        label: index === 0 ? "Server 1 · Primary" : index === 1 ? "Server 2 · Backup" : `Server ${index + 1}`,
        url: url.replace(/\{id\}/g, streamValues.id)
          .replace(/\{season\}/g, String(type === "tv" ? season : 0))
          .replace(/\{episode\}/g, String(type === "tv" ? episode || 1 : 0)),
        kind: "stream" as const,
      })),
    ];
  }, [episode, media.id, season, trailerKey, type]);
  const current = sources[selected];

  useEffect(() => {
    resumeApplied.current = false;
  }, [media.id, resumeSeconds]);

  useEffect(() => {
    if (type !== "tv" || episode === null || episode === undefined) return;
    const streamIndex = sources.findIndex((source) => source.kind === "stream");
    if (streamIndex >= 0) setSelected(streamIndex);
  }, [episode, season, sources, type]);

  useEffect(() => {
    if (current?.kind !== "trailer" || !youtubeContainerRef.current) return;
    let active = true;
    let player: YouTubePlayer | null = null;
    setYoutubeReady(false);
    loadYouTubeApi().then((youtube) => {
      if (!active || !youtubeContainerRef.current) return;
      player = new youtube.Player(youtubeContainerRef.current, {
        host: "https://www.youtube-nocookie.com",
        videoId: current.url,
        playerVars: { autoplay: 0, controls: 1, enablejsapi: 1, origin: window.location.origin, playsinline: 1, rel: 0 },
        events: {
          onReady: (event) => {
            youtubePlayerRef.current = event.target;
            setYoutubeReady(true);
          },
          onStateChange: (event) => {
            if (!party.isHost || !party.isActive) return;
            const time = event.target.getCurrentTime();
            if (event.data === 1) party.sendCommand({ action: "play", time, source: selected });
            else if (event.data === 2) party.sendCommand({ action: "pause", time, source: selected });
            else if (event.data === 3) party.sendCommand({ action: "seek", time, source: selected });
          },
        },
      });
    }).catch((cause: unknown) => {
      if (!active) return;
      console.error("Could not load the YouTube player.", cause);
      setStreamError("The trailer player could not be loaded. Check your connection or choose another source.");
    });
    return () => {
      active = false;
      player?.destroy();
      youtubePlayerRef.current = null;
    };
  }, [current?.kind, current?.url, party.isActive, party.isHost, party.sendCommand, selected]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !current || current.kind !== "stream") return;
    setStreamError("");
    if (current.url.includes(".m3u8")) {
      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = current.url;
        video.addEventListener("canplay", playNextEpisode, { once: true });
        return () => video.removeEventListener("canplay", playNextEpisode);
      } else if (Hls.isSupported()) {
        const hls = new Hls();
        hls.loadSource(current.url);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, playNextEpisode);
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) setStreamError("This stream could not be played. Try another source.");
        });
        return () => hls.destroy();
      } else {
        setStreamError("HLS playback is not supported in this browser.");
      }
    } else {
      video.src = current.url;
      video.addEventListener("canplay", playNextEpisode, { once: true });
      return () => video.removeEventListener("canplay", playNextEpisode);
    }
  }, [current]);

  useEffect(() => {
    const command = party.lastCommand;
    if (!command || party.isHost) return;
    if (command.action === "source" && typeof command.source === "number") setSelected(command.source);
    if (command.action === "episode" && typeof command.season === "number") {
      onEpisodeChange?.(command.season, command.episode ?? null);
    }

    if (current?.kind === "stream" && videoRef.current) {
      const video = videoRef.current;
      if (typeof command.time === "number" && Math.abs(video.currentTime - command.time) > 2) video.currentTime = command.time;
      if (command.action === "play") video.play().catch((cause: unknown) => {
        console.error("Could not sync guest playback.", cause);
        setStreamError("Press play to follow the host.");
      });
      if (command.action === "pause") video.pause();
    } else if (current?.kind === "trailer" && youtubePlayerRef.current && youtubeReady) {
      const player = youtubePlayerRef.current;
      if (typeof command.time === "number" && Math.abs(player.getCurrentTime() - command.time) > 2) player.seekTo(command.time, true);
      if (command.action === "play") player.playVideo();
      if (command.action === "pause") player.pauseVideo();
    }
  }, [current, onEpisodeChange, party.isHost, party.lastCommand, youtubeReady]);

  useEffect(() => {
    if (party.isHost && party.isActive && type === "tv") {
      party.sendCommand({ action: "episode", season, episode });
    }
  }, [episode, party.isActive, party.isHost, party.sendCommand, season, type]);

  function playNextEpisode() {
    if (!autoplayNextRef.current) return;
    autoplayNextRef.current = false;
    const video = videoRef.current;
    if (video) video.play().catch((cause: unknown) => {
      console.error("Could not autoplay the next episode.", cause);
      setStreamError("The next episode is ready. Press play to continue.");
    });
  }

  return (
    <div className={`overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl shadow-black/50 ${cinema ? "ring-1 ring-violet-400/20" : ""}`}>
      <div className="relative aspect-video bg-[#050506]">
        {current?.kind === "trailer" ? <div ref={youtubeContainerRef} className="absolute inset-0 h-full w-full" aria-label="Official trailer player" />
          : current?.kind === "stream" ? <video ref={videoRef} controls playsInline onTimeUpdate={onTimeUpdate}
            onLoadedMetadata={(event) => {
              if (resumeSeconds > 0 && !resumeApplied.current) {
                event.currentTarget.currentTime = resumeSeconds;
                resumeApplied.current = true;
              }
            }}
            onPlay={() => party.sendCommand({ action: "play", time: videoRef.current?.currentTime || 0, source: selected })}
            onPause={() => { flushProgress(); party.sendCommand({ action: "pause", time: videoRef.current?.currentTime || 0, source: selected }); }}
            onSeeked={() => party.sendCommand({ action: "seek", time: videoRef.current?.currentTime || 0, source: selected })}
            onEnded={() => {
              if (autoNext && type === "tv" && onNextEpisode?.()) autoplayNextRef.current = true;
            }}
            className="absolute inset-0 h-full w-full bg-black" /> : <div className="absolute inset-0 grid place-items-center px-6 text-center">
              <div><Play className="mx-auto text-violet-300" size={32} /><p className="mt-4 text-sm text-zinc-300">No trailer is available for this title.</p><p className="mt-1 text-xs text-zinc-500">Add a custom stream URL in .env.local to use this player.</p></div>
            </div>}
        {streamError && <p role="alert" className="absolute bottom-4 left-4 right-4 rounded-lg bg-red-950/90 p-3 text-center text-sm text-red-200">{streamError}</p>}
        <AnimatePresence>
          {party.lastReaction?.type === "reaction" && <motion.span key={party.lastReaction.id} initial={{ opacity: 0, y: 20, scale: .7 }} animate={{ opacity: [0, 1, 1, 0], y: [20, -25, -65, -105], scale: [0.7, 1.15, 1.15, 1] }} exit={{ opacity: 0 }} transition={{ duration: 2 }}
            className="pointer-events-none absolute bottom-8 left-1/2 z-10 -translate-x-1/2 text-5xl drop-shadow-lg" aria-label={`${party.lastReaction.name} reacted ${party.lastReaction.text}`}>{party.lastReaction.text}</motion.span>}
        </AnimatePresence>
      </div>
      <div className="flex flex-col gap-3 border-t border-white/[.08] bg-[#111217] px-3 py-3 md:flex-row md:items-center md:justify-between md:px-4">
        <div className="flex flex-wrap gap-2">
          {sources.map((source, index) => <button key={`${source.label}-${index}`} onClick={() => {
            setSelected(index);
            party.sendCommand({ action: "source", source: index, time: videoRef.current?.currentTime || 0 });
          }}
            className={`rounded-lg px-3 py-2 text-xs font-medium transition ${selected === index ? "bg-violet-500 text-white" : "border border-white/10 bg-white/[.03] text-zinc-400 hover:text-white"}`}>{source.label}</button>)}
          {!sources.length && <span className="px-2 py-2 text-xs text-zinc-500">No playable source configured</span>}
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => {
            if (!party.isActive) party.startParty();
            else if (party.isHost) {
              const url = `${window.location.origin}${window.location.pathname}?party=${party.roomCode}`;
              navigator.clipboard.writeText(url).catch((cause: unknown) => console.error("Could not copy the Watch Party link.", cause));
            } else party.leaveParty();
          }} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs transition ${party.isActive ? "bg-emerald-500/15 text-emerald-200" : "text-zinc-400 hover:bg-white/5 hover:text-white"}`}>
            <Radio size={14} />{party.isActive ? party.isHost ? "Share room" : "Leave party" : "Host party"}
          </button>
          {type === "tv" && <button onClick={() => setAutoNext(!autoNext)} aria-pressed={autoNext}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs transition ${autoNext ? "bg-violet-500/15 text-violet-200" : "text-zinc-400 hover:bg-white/5 hover:text-white"}`}>
            <SkipForward size={14} /> Auto-next {autoNext ? "on" : "off"}
          </button>}
          <button onClick={() => onCinemaChange(!cinema)} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs transition ${cinema ? "bg-violet-500/15 text-violet-200" : "text-zinc-400 hover:bg-white/5 hover:text-white"}`}>
            <Moon size={14} /> Cinema mode
          </button>
          <button onClick={() => videoRef.current?.requestFullscreen()} aria-label="Fullscreen player" className="grid h-9 w-9 place-items-center rounded-lg text-zinc-400 transition hover:bg-white/5 hover:text-white"><Maximize size={15} /></button>
        </div>
      </div>
      {party.status && !party.isActive && <p role="status" className="border-t border-white/[.06] px-4 py-2 text-xs text-amber-200">{party.status}</p>}
    </div>
  );
}
