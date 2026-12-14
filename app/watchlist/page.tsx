"use client";

import Link from "next/link";
import { Bookmark, Compass } from "lucide-react";
import { PosterCard } from "@/components/poster-card";
import { useAppStore } from "@/components/app-providers";

export default function WatchlistPage() {
  const { watchlist } = useAppStore();
  return (
    <main className="mx-auto min-h-screen max-w-[1500px] px-5 pb-16 pt-40 md:px-10 md:pt-36">
      <div className="mb-9">
        <p className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.25em] text-violet-300"><Bookmark size={13} /> Your collection</p>
        <h1 className="text-4xl font-black tracking-[-.04em] text-white md:text-5xl">Watchlist<span className="text-violet-300">.</span></h1>
        <p className="mt-3 text-sm text-zinc-400">{watchlist.length} {watchlist.length === 1 ? "title" : "titles"} saved for later</p>
      </div>
      {watchlist.length ? <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 md:gap-x-5 lg:grid-cols-5 xl:grid-cols-6">
        {watchlist.map((item) => <PosterCard key={`${item.type}-${item.id}`} media={item} type={item.type} />)}
      </div> : <div className="flex min-h-[35vh] flex-col items-center justify-center rounded-3xl border border-white/[.07] bg-white/[.02] text-center">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/[.05] text-violet-300"><Bookmark size={22} /></span>
        <h2 className="mt-5 text-lg font-semibold">Your watchlist is waiting</h2>
        <p className="mt-2 max-w-sm text-sm leading-6 text-zinc-500">Save movies and series you want to watch. They’ll be right here when you’re ready.</p>
        <Link href="/browse" className="mt-5 flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-semibold text-white"><Compass size={16} /> Explore catalog</Link>
      </div>}
    </main>
  );
}
