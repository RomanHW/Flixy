"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { Bookmark, Play, Star } from "lucide-react";
import { imageUrl, mediaTitle, mediaYear, type Media, type MediaType } from "@/lib/tmdb";
import { useAppStore } from "@/components/app-providers";

export function PosterCard({ media, type, rank, progress, resume }: {
  media: Media;
  type: MediaType;
  rank?: number;
  progress?: number;
  resume?: { progressSeconds?: number; seasonNumber?: number; episodeNumber?: number };
}) {
  const { isSaved, toggleWatchlist } = useAppStore();
  const poster = imageUrl(media.poster_path);
  const saved = isSaved(media.id, type);
  const title = mediaTitle(media);
  const resumeParams = new URLSearchParams();
  if (resume?.progressSeconds) resumeParams.set("t", String(Math.floor(resume.progressSeconds)));
  if (type === "tv" && resume?.seasonNumber) resumeParams.set("season", String(resume.seasonNumber));
  if (type === "tv" && resume?.episodeNumber) resumeParams.set("episode", String(resume.episodeNumber));
  const watchHref = `/watch/${type}/${media.id}${resumeParams.size ? `?${resumeParams.toString()}` : ""}`;

  return (
    <motion.article whileHover={{ y: -5, scale: 1.025 }} transition={{ duration: .2 }}
      className="group relative min-w-[145px] max-w-[190px] flex-1">
      {rank && <span className="pointer-events-none absolute -left-3 bottom-1 z-10 select-none text-[6rem] font-black leading-none tracking-[-.12em] text-white [text-shadow:0_4px_18px_rgba(0,0,0,.9)]">{rank}</span>}
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-white/[.08] bg-zinc-900 poster-shadow">
        <Link href={watchHref} aria-label={`Watch ${title}`} className="absolute inset-0">
          {poster ? (
            <Image src={poster} alt={title} fill sizes="(max-width: 640px) 40vw, 190px"
              className="object-cover transition duration-500 group-hover:scale-105" />
          ) : <div className="grid h-full place-items-center text-zinc-600">No poster</div>}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent opacity-80 transition group-hover:opacity-100" />
          <div className="absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-violet-500 text-white shadow-xl shadow-violet-900/40"><Play fill="currentColor" size={18} /></span>
          </div>
          <div className="absolute bottom-0 left-0 right-0 p-3">
            <p className="line-clamp-2 text-sm font-semibold text-white">{title}</p>
            <div className="mt-1.5 flex items-center gap-2 text-xs text-zinc-300">
              <span className="flex items-center gap-1 text-amber-300"><Star size={12} fill="currentColor" />{media.vote_average ? media.vote_average.toFixed(1) : "—"}</span>
              <span>{mediaYear(media)}</span>
            </div>
          </div>
        </Link>
        <button onClick={() => toggleWatchlist(media, type)} aria-label={saved ? "Remove from watchlist" : "Add to watchlist"}
          className={`absolute right-2 top-2 z-20 grid h-8 w-8 place-items-center rounded-full border backdrop-blur-md transition ${saved ? "border-violet-400/40 bg-violet-500 text-white" : "border-white/10 bg-black/50 text-white hover:bg-violet-500"}`}>
          <Bookmark size={15} fill={saved ? "currentColor" : "none"} />
        </button>
        {progress !== undefined && <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20"><div className="h-full bg-violet-500" style={{ width: `${Math.min(progress, 100)}%` }} /></div>}
      </div>
    </motion.article>
  );
}
