"use client";

import { useCallback, useEffect, useRef } from "react";
import { useAppStore } from "@/components/app-providers";
import type { Media, MediaType } from "@/lib/tmdb";

export function useWatchProgress(
  media: Media,
  type: MediaType,
  season: number,
  episode: number | null | undefined,
  videoRef: React.RefObject<HTMLVideoElement | null>,
) {
  const { saveProgress } = useAppStore();
  const timer = useRef<number | null>(null);
  const saveRef = useRef(saveProgress);
  saveRef.current = saveProgress;

  const flush = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration) || video.duration <= 0) return;
    saveRef.current(media, type, video.currentTime, video.duration, type === "tv" ? season : 0, type === "tv" ? episode || 0 : 0);
  }, [episode, media, season, type, videoRef]);

  const onTimeUpdate = useCallback(() => {
    if (timer.current !== null) return;
    timer.current = window.setTimeout(flush, 10_000);
  }, [flush]);

  useEffect(() => {
    const saveWhenLeaving = () => flush();
    const saveWhenHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", saveWhenLeaving);
    document.addEventListener("visibilitychange", saveWhenHidden);
    return () => {
      window.removeEventListener("pagehide", saveWhenLeaving);
      document.removeEventListener("visibilitychange", saveWhenHidden);
      flush();
    };
  }, [flush]);

  return { onTimeUpdate, flush };
}
