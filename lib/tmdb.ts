export const TMDB_IMAGE = "https://image.tmdb.org/t/p";

export type MediaType = "movie" | "tv";

export interface Media {
  id: number;
  title?: string;
  name?: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average: number;
  genre_ids?: number[];
  media_type?: MediaType | "person";
  adult?: boolean;
}

export interface MediaDetails extends Media {
  genres?: { id: number; name: string }[];
  runtime?: number;
  episode_run_time?: number[];
  number_of_seasons?: number;
  seasons?: { id: number; name: string; season_number: number; episode_count: number }[];
  credits?: {
    cast: { id: number; name: string; character: string; profile_path: string | null }[];
    crew: { id: number; name: string; job: string }[];
  };
  videos?: {
    results: { key: string; site: string; type: string; name: string }[];
  };
}

export interface TmdbResponse<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

const TMDB_KEY_STORAGE = "flixy-tmdb-api-key";
const buildTimeApiKey = process.env.NEXT_PUBLIC_TMDB_API_KEY?.trim() || "";

export function getTmdbApiKey(): string {
  if (typeof window !== "undefined") {
    const storedKey = window.localStorage.getItem(TMDB_KEY_STORAGE)?.trim();
    if (storedKey) return storedKey;
  }
  return buildTimeApiKey;
}

export function hasStoredTmdbApiKey(): boolean {
  return typeof window !== "undefined" && Boolean(window.localStorage.getItem(TMDB_KEY_STORAGE)?.trim());
}

export function saveTmdbApiKey(value: string): void {
  const key = value.trim();
  if (!key) throw new Error("Enter a TMDB API key.");
  window.localStorage.setItem(TMDB_KEY_STORAGE, key);
}

export function clearTmdbApiKey(): void {
  window.localStorage.removeItem(TMDB_KEY_STORAGE);
}

export function imageUrl(path: string | null | undefined, size = "w500"): string | null {
  return path ? `${TMDB_IMAGE}/${size}${path}` : null;
}

export function mediaTitle(media: Media): string {
  return media.title || media.name || "Untitled";
}

export function mediaYear(media: Media): string {
  const date = media.release_date || media.first_air_date;
  return date ? date.slice(0, 4) : "—";
}

async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const apiKey = getTmdbApiKey();
  const query = new URLSearchParams({ language: "en-US", ...params });
  const response = await fetch(`/api/tmdb${path}?${query.toString()}`, {
    headers: apiKey ? { "x-tmdb-api-key": apiKey } : undefined,
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null) as { status_message?: string } | null;
    if (result?.status_message) throw new Error(result.status_message);
    throw new Error(`TMDB request failed (${response.status}). Please try again.`);
  }
  return response.json() as Promise<T>;
}

export function getTrending(type: "all" | MediaType = "all") {
  return tmdb<TmdbResponse<Media>>(`/trending/${type}/day`);
}

export function getPopular(type: MediaType, page = 1) {
  return tmdb<TmdbResponse<Media>>(`/${type}/popular`, { page: String(page) });
}

export function getTopRated(type: MediaType, page = 1) {
  return tmdb<TmdbResponse<Media>>(`/${type}/top_rated`, { page: String(page) });
}

export function getAnime(page = 1) {
  return tmdb<TmdbResponse<Media>>("/discover/tv", {
    with_genres: "16",
    with_original_language: "ja",
    sort_by: "popularity.desc",
    page: String(page),
  });
}

export function searchMulti(query: string) {
  return tmdb<TmdbResponse<Media>>("/search/multi", { query, include_adult: "false" });
}

export function getGenres(type: MediaType) {
  return tmdb<{ genres: { id: number; name: string }[] }>(`/genre/${type}/list`);
}

export function discover(params: {
  type: MediaType;
  page?: number;
  genre?: string;
  year?: string;
  sort?: string;
  anime?: boolean;
}) {
  const query: Record<string, string> = {
    page: String(params.page || 1),
    sort_by: params.type === "tv" && params.sort === "primary_release_date.desc"
      ? "first_air_date.desc"
      : params.sort || "popularity.desc",
  };
  if (params.genre) query.with_genres = params.genre;
  if (params.year) query[params.type === "movie" ? "primary_release_year" : "first_air_date_year"] = params.year;
  if (params.anime) {
    query.with_genres = params.genre ? `${params.genre},16` : "16";
    query.with_original_language = "ja";
  } else if (params.type === "tv" && params.sort === "popularity.desc") {
    query.with_original_language = "en";
  }
  return tmdb<TmdbResponse<Media>>(`/discover/${params.type}`, query);
}

export function getDetails(type: MediaType, id: string | number) {
  return tmdb<MediaDetails>(`/${type}/${id}`, { append_to_response: "credits,videos,recommendations" });
}

export function getSeason(id: string | number, season: number) {
  return tmdb<{
    episodes: { id: number; name: string; overview: string; still_path: string | null; episode_number: number; runtime: number | null }[];
  }>(`/tv/${id}/season/${season}`);
}

export function getRecommendations(type: MediaType, id: string | number) {
  return tmdb<TmdbResponse<Media>>(`/${type}/${id}/recommendations`);
}
