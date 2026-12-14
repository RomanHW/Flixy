"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, Play, Star, Users } from "lucide-react";
import { ErrorState } from "@/components/error-state";
import { MediaRow } from "@/components/media-row";
import { WatchPlayer } from "@/components/watch-player";
import { WatchPartyProvider, WatchPartyStage } from "@/components/watch-party";
import { useAppStore } from "@/components/app-providers";
import { imageUrl, mediaTitle, mediaYear, getDetails, getRecommendations, getSeason, type Media, type MediaDetails, type MediaType } from "@/lib/tmdb";

interface Episode {
  id: number;
  name: string;
  overview: string;
  still_path: string | null;
  episode_number: number;
  runtime: number | null;
}

export default function WatchPage() {
  const params = useParams<{ type: string; id: string }>();
  const type: MediaType = params.type === "tv" || params.type === "anime" ? "tv" : "movie";
  const [details, setDetails] = useState<MediaDetails | null>(null);
  const [recommendations, setRecommendations] = useState<Media[]>([]);
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [season, setSeason] = useState(1);
  const [episode, setEpisode] = useState<number | null>(null);
  const [cinema, setCinema] = useState(false);
  const [resumeSeconds, setResumeSeconds] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const { progressEntries } = useAppStore();

  useEffect(() => {
    let active = true;
    Promise.all([getDetails(type, params.id), getRecommendations(type, params.id)])
      .then(([media, related]) => {
        if (!active) return;
        setDetails(media);
        setRecommendations(related.results);
        const firstSeason = media.seasons?.find((item) => item.season_number > 0)?.season_number || 1;
        const search = new URLSearchParams(window.location.search);
        const requestedSeason = Number(search.get("season"));
        const requestedEpisode = Number(search.get("episode"));
        const resumeTime = Number(search.get("t"));
        setSeason(Number.isInteger(requestedSeason) && requestedSeason > 0 ? requestedSeason : firstSeason);
        setEpisode(Number.isInteger(requestedEpisode) && requestedEpisode > 0 ? requestedEpisode : null);
        setResumeSeconds(Number.isFinite(resumeTime) && resumeTime > 0 ? resumeTime : 0);
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Could not load this title."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [params.id, type]);

  useEffect(() => {
    if (type !== "tv" || !details) return;
    getSeason(details.id, season).then((response) => {
      setEpisodes(response.episodes);
    }).catch((cause: unknown) => {
      console.error("Could not load season episodes.", cause);
      setEpisodes([]);
    });
  }, [details, season, type]);

  const trailerKey = useMemo(() => details?.videos?.results.find((video) => video.site === "YouTube" && video.type === "Trailer")?.key, [details]);
  const director = details?.credits?.crew.find((person) => person.job === "Director" || person.job === "Executive Producer");
  const cast = details?.credits?.cast.slice(0, 8) || [];
  const activeEpisode = episodes.find((item) => item.episode_number === episode);
  const setEpisodeFromParty = useCallback((nextSeason: number, nextEpisode: number | null) => {
    setResumeSeconds(0);
    setSeason(nextSeason);
    setEpisode(nextEpisode);
  }, []);

  if (loading) return <main className="min-h-screen px-5 pt-40"><div className="mx-auto max-w-6xl animate-pulse"><div className="aspect-video rounded-2xl bg-white/[.04]" /><div className="mt-8 h-8 w-1/3 rounded bg-white/[.04]" /></div></main>;
  if (error) return <main className="pt-36"><ErrorState message={error} /></main>;
  if (!details) return <main className="pt-36"><ErrorState message="This title could not be found." /></main>;

  return (
    <main className={`min-h-screen pb-16 pt-36 transition-colors ${cinema ? "bg-black" : ""}`}>
      <div className="mx-auto max-w-[1300px] px-5 md:px-8">
        <Link href="/browse" className={`mb-5 inline-flex items-center gap-2 text-xs font-medium text-zinc-400 transition hover:text-white ${cinema ? "opacity-20" : ""}`}><ArrowLeft size={14} /> Back to catalog</Link>
        <WatchPartyProvider mediaId={details.id} mediaType={type}>
          <WatchPartyStage>
            <WatchPlayer media={details} type={type} trailerKey={trailerKey} cinema={cinema} onCinemaChange={setCinema}
              season={season} episode={episode} resumeSeconds={resumeSeconds} onEpisodeChange={setEpisodeFromParty} onNextEpisode={() => {
                const currentIndex = episodes.findIndex((item) => item.episode_number === episode);
                const nextEpisode = episodes[currentIndex + 1];
                if (!nextEpisode) return false;
                setResumeSeconds(0);
                setEpisode(nextEpisode.episode_number);
                return true;
              }} />
          </WatchPartyStage>
        </WatchPartyProvider>
        <div className={`mt-7 grid gap-10 transition-opacity lg:grid-cols-[1fr_280px] ${cinema ? "opacity-20" : ""}`}>
          <section>
            <div className="flex flex-wrap items-start justify-between gap-5">
              <div><div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-violet-500/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-violet-200">{type === "tv" ? "TV series" : "Movie"}</span>
                {details.genres?.slice(0, 3).map((genre) => <span key={genre.id} className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-zinc-400">{genre.name}</span>)}
              </div>
              <h1 className="text-3xl font-black tracking-[-.04em] text-white md:text-4xl">{mediaTitle(details)}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-zinc-400">
                <span className="flex items-center gap-1.5 text-amber-300"><Star size={15} fill="currentColor" />{details.vote_average?.toFixed(1)}</span>
                <span className="flex items-center gap-1.5"><CalendarDays size={14} />{mediaYear(details)}</span>
                {details.runtime && <span className="flex items-center gap-1.5"><Clock3 size={14} />{details.runtime} min</span>}
              </div></div>
            </div>
            <h2 className="mt-8 text-sm font-bold text-white">Synopsis</h2>
            <p className="mt-2 max-w-3xl text-sm leading-7 text-zinc-400">{details.overview || "No synopsis is available for this title."}</p>

            {type === "tv" && <section className="mt-9">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-white">Episodes</h2>
                <select value={season} onChange={(event) => { setResumeSeconds(0); setEpisode(null); setSeason(Number(event.target.value)); }} aria-label="Select season" className="rounded-lg border border-white/10 bg-[#111318] px-3 py-2 text-sm text-zinc-200 outline-none">
                  {details.seasons?.filter((item) => item.season_number > 0).map((item) => <option key={item.id} value={item.season_number}>{item.name}</option>)}
                </select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {episodes.map((item) => {
                  const saved = progressEntries.find((entry) => entry.id === details.id && entry.type === "tv"
                    && entry.seasonNumber === season && entry.episodeNumber === item.episode_number);
                  return <button key={item.id} onClick={() => { setResumeSeconds(0); setEpisode(item.episode_number); }}
                  className={`flex gap-3 rounded-xl border p-3 text-left transition ${episode === item.episode_number ? "border-violet-400/50 bg-violet-500/[.08]" : "border-white/[.08] bg-white/[.025] hover:bg-white/[.05]"}`}>
                  <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-zinc-900">
                    {imageUrl(item.still_path, "w300") && <Image src={imageUrl(item.still_path, "w300")!} alt="" fill sizes="112px" className="object-cover" />}
                    <span className="absolute inset-0 grid place-items-center bg-black/20"><Play size={16} fill="currentColor" /></span>
                    {saved && <span className="absolute bottom-0 left-0 right-0 h-1 bg-white/20"><span className="block h-full bg-violet-400" style={{ width: `${saved.completed ? 100 : saved.progress || 0}%` }} /></span>}
                    {saved?.completed && <CheckCircle2 size={17} className="absolute right-1.5 top-1.5 text-emerald-300 drop-shadow" aria-label="Watched" />}
                  </div>
                  <div className="min-w-0"><span className="text-[10px] font-semibold uppercase tracking-wider text-violet-300">Episode {item.episode_number}{item.runtime ? ` · ${item.runtime} min` : ""}</span>
                    <h3 className="mt-1 truncate text-sm font-semibold text-white">{item.name}</h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-500">{item.overview}</p>
                  </div>
                </button>;
                })}
              </div>
              {activeEpisode && <p className="mt-3 text-xs text-zinc-500">Selected: Season {season}, Episode {activeEpisode.episode_number} · Trailer playback remains available above.</p>}
            </section>}

            {recommendations.length > 0 && <div className="mt-10"><MediaRow title="You may also like" items={recommendations.slice(0, 12)} type={type} /></div>}
          </section>
          <aside>
            <div className="relative mx-auto aspect-[2/3] w-48 overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 poster-shadow lg:w-full">
              {imageUrl(details.poster_path) && <Image src={imageUrl(details.poster_path)!} alt={mediaTitle(details)} fill sizes="280px" className="object-cover" />}
            </div>
            {director && <div className="mt-5 rounded-xl border border-white/[.08] bg-white/[.025] p-4"><p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">{type === "tv" ? "Creator / director" : "Director"}</p><p className="mt-2 text-sm font-medium text-white">{director.name}</p></div>}
            <div className="mt-5 rounded-xl border border-white/[.08] bg-white/[.025] p-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white"><Users size={15} className="text-violet-300" /> Top cast</h2>
              <div className="mt-4 space-y-3">{cast.map((person) => <div key={person.id} className="flex items-center gap-3">
                <div className="relative h-9 w-9 overflow-hidden rounded-full bg-zinc-800">
                  {imageUrl(person.profile_path, "w185") && <Image src={imageUrl(person.profile_path, "w185")!} alt="" fill sizes="36px" className="object-cover" />}
                </div><div className="min-w-0"><p className="truncate text-xs font-medium text-zinc-200">{person.name}</p><p className="truncate text-[10px] text-zinc-500">{person.character}</p></div>
              </div>)}</div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
