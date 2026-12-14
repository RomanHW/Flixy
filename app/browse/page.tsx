"use client";

import { useEffect, useState } from "react";
import { Filter, LoaderCircle } from "lucide-react";
import { ErrorState } from "@/components/error-state";
import { PosterCard } from "@/components/poster-card";
import { discover, getGenres, type Media, type MediaType } from "@/lib/tmdb";

type CatalogType = MediaType | "anime";
type Genre = { id: number; name: string };

const sorts = [
  { value: "popularity.desc", label: "Most popular" },
  { value: "vote_average.desc", label: "Top rated" },
  { value: "primary_release_date.desc", label: "Newest" },
];

export default function BrowsePage() {
  const [type, setType] = useState<CatalogType>("movie");
  const [genre, setGenre] = useState("");
  const [year, setYear] = useState("");
  const [sort, setSort] = useState("popularity.desc");
  const [genres, setGenres] = useState<Genre[]>([]);
  const [items, setItems] = useState<Media[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("type");
    if (requested === "movie" || requested === "tv" || requested === "anime") setType(requested);
  }, []);

  useEffect(() => {
    getGenres(type === "movie" ? "movie" : "tv")
      .then(({ genres: list }) => setGenres(type === "anime" ? list.filter((item) => item.id !== 16 && item.id !== 10762) : list))
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Could not load genres."));
  }, [type]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const request = type === "anime"
      ? discover({ type: "tv", page, genre, year, sort, anime: true })
      : discover({ type, page, genre, year, sort });
    request.then((response) => {
      if (!active) return;
      setItems((current) => page === 1 ? response.results : [...current, ...response.results]);
      setTotalPages(response.total_pages);
      setError("");
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not load catalog.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [type, genre, year, sort, page]);

  const changeFilter = (update: () => void) => {
    setItems([]);
    setPage(1);
    update();
  };

  return (
    <main className="mx-auto min-h-screen max-w-[1500px] px-5 pb-16 pt-40 md:px-10 md:pt-36">
      <div className="mb-9 flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <p className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.25em] text-violet-300"><Filter size={13} /> Explore the catalog</p>
          <h1 className="text-4xl font-black tracking-[-.04em] text-white md:text-5xl">Find your next <span className="text-violet-300">favorite.</span></h1>
          <p className="mt-3 max-w-lg text-sm leading-6 text-zinc-400">A world of stories, hand-picked from movies, series and anime.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["movie", "tv", "anime"] as CatalogType[]).map((value) => <button key={value} onClick={() => changeFilter(() => { setType(value); setGenre(""); })}
            className={`rounded-xl border px-4 py-2.5 text-sm font-medium capitalize transition ${type === value ? "border-violet-400/40 bg-violet-500/15 text-violet-200" : "border-white/10 bg-white/[.03] text-zinc-400 hover:bg-white/[.07]"}`}>{value === "tv" ? "TV Shows" : value}</button>)}
        </div>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-3 rounded-2xl border border-white/[.07] bg-white/[.025] p-3 sm:grid-cols-3">
        <label className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Genre
          <select value={genre} onChange={(event) => changeFilter(() => setGenre(event.target.value))} className="mt-2 block h-11 w-full rounded-xl border border-white/10 bg-[#111318] px-3 text-sm normal-case tracking-normal text-zinc-200 outline-none focus:border-violet-400/50">
            <option value="">All genres</option>{genres.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Release year
          <select value={year} onChange={(event) => changeFilter(() => setYear(event.target.value))} className="mt-2 block h-11 w-full rounded-xl border border-white/10 bg-[#111318] px-3 text-sm normal-case tracking-normal text-zinc-200 outline-none focus:border-violet-400/50">
            <option value="">Any year</option>{Array.from({ length: 40 }, (_, index) => String(new Date().getFullYear() - index)).map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="text-[10px] font-semibold uppercase tracking-widest text-zinc-500">Sort by
          <select value={sort} onChange={(event) => changeFilter(() => setSort(event.target.value))} className="mt-2 block h-11 w-full rounded-xl border border-white/10 bg-[#111318] px-3 text-sm normal-case tracking-normal text-zinc-200 outline-none focus:border-violet-400/50">
            {sorts.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
      </div>

      {error ? <ErrorState message={error} /> : <><div className="mb-5 flex items-center justify-between">
        <p className="text-sm text-zinc-400">{items.length ? `${items.length} titles` : "Catalog"}</p>
        {loading && <LoaderCircle className="animate-spin text-violet-300" size={18} />}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 md:gap-x-5 lg:grid-cols-5 xl:grid-cols-6">
        {items.map((item) => <PosterCard key={`${type}-${item.id}`} media={item} type={type === "anime" ? "tv" : type} />)}
      </div>
      {!loading && page < totalPages && <div className="mt-12 flex justify-center"><button onClick={() => setPage((current) => current + 1)}
        className="rounded-xl border border-white/10 bg-white/[.04] px-6 py-3 text-sm font-semibold text-white transition hover:border-violet-400/30 hover:bg-violet-500/10">Load more</button></div>}
      {!loading && items.length === 0 && <p className="py-16 text-center text-sm text-zinc-500">No titles match these filters.</p>}
      </>}
    </main>
  );
}
