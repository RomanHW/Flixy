"use client";

import { useEffect, useState } from "react";
import { ErrorState } from "@/components/error-state";
import { HeroSpotlight } from "@/components/hero-spotlight";
import { MediaRow } from "@/components/media-row";
import { PosterCard } from "@/components/poster-card";
import { useAppStore } from "@/components/app-providers";
import { discover, getAnime, getGenres, getPopular, getTopRated, getTrending, type Media } from "@/lib/tmdb";

interface HomeData {
  trending: Media[];
  movies: Media[];
  series: Media[];
  anime: Media[];
  top: Media[];
  action: Media[];
  genreNames: Record<number, string>;
}

export default function HomePage() {
  const [data, setData] = useState<HomeData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const { continueWatching } = useAppStore();

  useEffect(() => {
    Promise.all([getTrending("all"), getPopular("movie"), getTopRated("tv"), getAnime(), discover({ type: "movie", genre: "28" }), getGenres("movie"), getGenres("tv")])
      .then(([trending, movies, series, anime, action, movieGenres, tvGenres]) => {
        const genreNames: Record<number, string> = {};
        [...movieGenres.genres, ...tvGenres.genres].forEach((genre) => { genreNames[genre.id] = genre.name; });
        const daily = trending.results.filter((item) => item.media_type === "movie" || item.media_type === "tv");
        setData({
          trending: daily,
          movies: movies.results,
          series: series.results,
          anime: anime.results,
          top: daily.slice(0, 10),
          action: action.results,
          genreNames,
        });
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Something went wrong while loading titles."))
      .finally(() => setLoading(false));
  }, []);

  if (error) return <main className="pt-36"><ErrorState message={error} /></main>;
  if (loading || !data) return <main className="min-h-screen pt-36"><div className="mx-auto max-w-[1500px] animate-pulse px-6"><div className="h-[420px] rounded-3xl bg-white/[.04]" /><div className="mt-10 h-48 rounded-2xl bg-white/[.03]" /></div></main>;

  return (
    <main className="min-h-screen pb-12">
      <HeroSpotlight items={data.trending} genreNames={data.genreNames} />
      {continueWatching.length > 0 && <section className="mb-10 px-5 md:px-10">
        <div className="mb-4"><p className="mb-1 text-[10px] font-bold uppercase tracking-[.25em] text-violet-300">Pick up where you left off</p><h2 className="text-xl font-bold md:text-2xl">Continue watching</h2></div>
        <div className="flex gap-4 overflow-x-auto pb-2">
          {continueWatching.map((item) => <PosterCard key={`${item.type}-${item.id}`} media={item} type={item.type} progress={item.progress} resume={item} />)}
        </div>
      </section>}
      <MediaRow title="Top 10 Today" items={data.top} ranked />
      <MediaRow title="Trending now" items={data.trending} />
      <MediaRow title="Popular movies" items={data.movies} type="movie" />
      <MediaRow title="Top rated series" items={data.series} type="tv" />
      <MediaRow title="Trending anime" items={data.anime} type="tv" />
      <MediaRow title="Action & adventure" items={data.action} type="movie" />
      <footer className="mx-5 mt-16 border-t border-white/[.07] py-6 text-center text-xs text-zinc-600 md:mx-10">
        Movie and TV metadata provided by TMDB. Flixy is not endorsed or certified by TMDB.
      </footer>
    </main>
  );
}
