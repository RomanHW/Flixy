"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Info, Play, Star } from "lucide-react";
import { imageUrl, mediaTitle, mediaYear, type Media } from "@/lib/tmdb";

export function HeroSpotlight({ items, genreNames }: { items: Media[]; genreNames: Record<number, string> }) {
  const [active, setActive] = useState(0);
  const slides = items.filter((item) => item.backdrop_path).slice(0, 6);

  useEffect(() => {
    if (slides.length < 2) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % slides.length), 7000);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  if (!slides.length) return null;
  const item = slides[active];
  const type = item.media_type === "tv" ? "tv" : "movie";
  const backdrop = imageUrl(item.backdrop_path, "original");

  return (
    <section className="relative -mt-2 min-h-[660px] overflow-hidden md:min-h-[730px]">
      <AnimatePresence mode="wait">
        <motion.div key={item.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .8 }}
          className="absolute inset-0">
          {backdrop && <Image src={backdrop} alt="" fill priority sizes="100vw" className="object-cover object-center opacity-55" />}
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090b] via-[#09090b]/75 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/10 to-[#09090b]/35" />
        </motion.div>
      </AnimatePresence>
      <div className="relative mx-auto flex min-h-[660px] max-w-[1500px] items-end px-6 pb-16 pt-44 md:min-h-[730px] md:px-12 md:pb-24">
        <AnimatePresence mode="wait">
          <motion.div key={`copy-${item.id}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: .45 }} className="max-w-2xl">
            <div className="mb-5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.25em] text-violet-300">
              <span className="h-px w-8 bg-violet-400" /> Today’s spotlight
            </div>
            <h1 className="max-w-2xl text-4xl font-black leading-[1.05] tracking-[-.045em] text-white sm:text-5xl md:text-7xl">{mediaTitle(item)}</h1>
            <div className="mt-5 flex flex-wrap items-center gap-3 text-xs font-medium text-zinc-300 md:text-sm">
              <span className="flex items-center gap-1.5 text-amber-300"><Star size={15} fill="currentColor" />{item.vote_average?.toFixed(1) || "—"}</span>
              <span>{mediaYear(item)}</span><span className="rounded border border-white/20 px-1.5 py-0.5 text-[10px] tracking-wide text-zinc-200">HD</span>
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px]">{type === "tv" ? "Series" : "Movie"}</span>
              {item.genre_ids?.filter((genre) => genreNames[genre]).slice(0, 2).map((genre) => <span key={genre} className="rounded-full border border-white/10 bg-white/[.04] px-2.5 py-1 text-[11px]">{genreNames[genre]}</span>)}
            </div>
            <p className="mt-5 line-clamp-2 max-w-xl text-sm leading-6 text-zinc-300 md:text-base md:leading-7">{item.overview}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={`/watch/${type}/${item.id}`} className="flex items-center gap-2 rounded-xl bg-violet-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-violet-950/40 transition hover:bg-violet-400">
                <Play size={16} fill="currentColor" /> Watch now
              </Link>
              <Link href={`/watch/${type}/${item.id}`} className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/[.07] px-5 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15">
                <Info size={16} /> More info
              </Link>
            </div>
          </motion.div>
        </AnimatePresence>
        <div className="absolute bottom-8 right-7 flex items-center gap-2 md:bottom-12 md:right-12">
          {slides.map((slide, index) => <button key={slide.id} onClick={() => setActive(index)} aria-label={`Show ${mediaTitle(slide)}`}
            className={`h-1.5 rounded-full transition-all ${active === index ? "w-8 bg-violet-400" : "w-1.5 bg-white/40 hover:bg-white/70"}`} />)}
        </div>
      </div>
    </section>
  );
}
