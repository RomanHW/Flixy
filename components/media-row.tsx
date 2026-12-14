"use client";

import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Media, MediaType } from "@/lib/tmdb";
import { PosterCard } from "@/components/poster-card";

export function MediaRow({ title, items, type = "movie", ranked = false }: {
  title: string;
  items: Media[];
  type?: MediaType;
  ranked?: boolean;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  if (!items.length) return null;
  const scroll = (direction: number) => scroller.current?.scrollBy({ left: direction * 640, behavior: "smooth" });

  return (
    <section className="group/row relative mb-10">
      <div className="mb-4 flex items-end justify-between px-5 md:px-10">
        <div><p className="mb-1 text-[10px] font-bold uppercase tracking-[.25em] text-violet-300">{ranked ? "The daily countdown" : "Curated for you"}</p>
          <h2 className="text-xl font-bold tracking-tight text-white md:text-2xl">{title}</h2></div>
        <div className="hidden gap-2 md:flex">
          <button onClick={() => scroll(-1)} aria-label={`Scroll ${title} left`} className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[.04] text-white transition hover:bg-white/10"><ChevronLeft size={18} /></button>
          <button onClick={() => scroll(1)} aria-label={`Scroll ${title} right`} className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[.04] text-white transition hover:bg-white/10"><ChevronRight size={18} /></button>
        </div>
      </div>
      <div ref={scroller} className="hide-scrollbar flex gap-4 overflow-x-auto px-5 pb-3 pt-1 md:gap-5 md:px-10">
        {items.map((item, index) => <PosterCard key={`${type}-${item.id}`} media={item}
          type={item.media_type === "tv" ? "tv" : item.media_type === "movie" ? "movie" : type}
          rank={ranked ? index + 1 : undefined} />)}
      </div>
    </section>
  );
}
