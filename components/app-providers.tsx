"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import type { Media, MediaType } from "@/lib/tmdb";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { AccountDialog } from "@/components/account-dialog";
import { TmdbKeyDialog } from "@/components/tmdb-key-dialog";

export interface SavedMedia {
  id: number;
  type: MediaType;
  title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  release_date?: string;
  first_air_date?: string;
  progress?: number;
  progressSeconds?: number;
  durationSeconds?: number;
  seasonNumber?: number;
  episodeNumber?: number;
  completed?: boolean;
  updatedAt?: string;
}

export interface WatchProgressEntry extends SavedMedia {
  progressSeconds: number;
  durationSeconds: number;
  seasonNumber: number;
  episodeNumber: number;
  completed: boolean;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  avatar: number;
  avatarUrl?: string;
  pinHash?: string;
  pinSalt?: string;
}

interface ProfileData {
  watchlist: SavedMedia[];
  continueWatching: SavedMedia[];
  progressEntries: WatchProgressEntry[];
  autoNext: boolean;
}

interface CloudProfileRow {
  id: string;
  name: string;
  avatar_url: string | null;
  avatar_index: number;
  pin_hash: string | null;
}

interface CloudWatchlistRow {
  profile_id: string;
  tmdb_id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  added_at: string;
}

interface CloudProgressRow {
  profile_id: string;
  tmdb_id: number;
  media_type: MediaType;
  season_number: number;
  episode_number: number;
  title: string;
  poster_path: string | null;
  progress_seconds: number;
  duration_seconds: number;
  completed: boolean;
  updated_at: string;
}

interface AppContextValue {
  profiles: UserProfile[];
  activeProfile: UserProfile | null;
  hydrated: boolean;
  profileDialogOpen: boolean;
  profileDialogMode: "profiles" | "manage";
  accountDialogOpen: boolean;
  user: User | null;
  cloudConfigured: boolean;
  cloudSyncStatus: string;
  openAuthDialog: () => void;
  closeAuthDialog: () => void;
  signOut: () => Promise<void>;
  openTmdbSettings: () => void;
  watchlist: SavedMedia[];
  continueWatching: SavedMedia[];
  progressEntries: WatchProgressEntry[];
  autoNext: boolean;
  openProfileSwitcher: (mode?: "profiles" | "manage") => void;
  closeProfileSwitcher: () => void;
  createProfile: (name: string, avatar: number, pin?: string) => Promise<UserProfile>;
  selectProfile: (id: string, pin?: string) => Promise<boolean>;
  updateProfile: (id: string, name: string, avatar: number, pin?: string, avatarUrl?: string) => Promise<void>;
  clearProfilePin: (id: string) => void;
  deleteProfile: (id: string) => void;
  isSaved: (id: number, type: MediaType) => boolean;
  toggleWatchlist: (media: Media, type: MediaType) => void;
  saveProgress: (media: Media, type: MediaType, progressSeconds: number, durationSeconds: number, seasonNumber?: number, episodeNumber?: number) => void;
  setAutoNext: (enabled: boolean) => void;
}

const PROFILE_KEY = "flixy-profiles";
const ACTIVE_PROFILE_KEY = "flixy-active-profile";
const LEGACY_WATCHLIST_KEY = "flixy-watchlist";
const LEGACY_PROGRESS_KEY = "flixy-progress";
const AppContext = createContext<AppContextValue | null>(null);

function toSaved(media: Media, type: MediaType): SavedMedia {
  return {
    id: media.id,
    type,
    title: media.title || media.name || "Untitled",
    overview: media.overview,
    poster_path: media.poster_path,
    backdrop_path: media.backdrop_path,
    vote_average: media.vote_average,
    release_date: media.release_date,
    first_air_date: media.first_air_date,
  };
}

function profileDataKey(id: string) {
  return `flixy-profile-data:${id}`;
}

function normalizeProgress(item: SavedMedia): WatchProgressEntry {
  return {
    ...item,
    progressSeconds: item.progressSeconds || 0,
    durationSeconds: item.durationSeconds || 0,
    seasonNumber: item.seasonNumber || 0,
    episodeNumber: item.episodeNumber || 0,
    completed: item.completed || false,
    updatedAt: item.updatedAt || new Date().toISOString(),
  };
}

function readProfileData(id: string): ProfileData {
  try {
    const stored = localStorage.getItem(profileDataKey(id));
    if (stored) {
      const data = JSON.parse(stored) as Partial<ProfileData>;
      const continueWatching = Array.isArray(data.continueWatching) ? data.continueWatching : [];
      return {
        watchlist: Array.isArray(data.watchlist) ? data.watchlist : [],
        continueWatching,
        progressEntries: Array.isArray(data.progressEntries)
          ? data.progressEntries.map(normalizeProgress)
          : continueWatching.map(normalizeProgress),
        autoNext: Boolean(data.autoNext),
      };
    }
  } catch (error) {
    console.error("Could not restore this profile's Flixy data.", error);
  }
  return { watchlist: [], continueWatching: [], progressEntries: [], autoNext: false };
}

function mergeByKey<T>(local: T[], cloud: T[], keyOf: (item: T) => string, updatedAtOf?: (item: T) => string) {
  const entries = new Map(local.map((item) => [keyOf(item), item]));
  cloud.forEach((item) => {
    const key = keyOf(item);
    const previous = entries.get(key);
    if (!previous || !updatedAtOf || updatedAtOf(item) >= updatedAtOf(previous)) entries.set(key, item);
  });
  return [...entries.values()];
}

function profilePinValue(profile: UserProfile) {
  return profile.pinHash && profile.pinSalt ? `${profile.pinSalt}:${profile.pinHash}` : null;
}

function fromCloudPin(value: string | null) {
  if (!value) return {};
  const [pinSalt, pinHash] = value.split(":");
  return pinSalt && pinHash ? { pinSalt, pinHash } : {};
}

function progressKey(item: Pick<WatchProgressEntry, "id" | "type" | "seasonNumber" | "episodeNumber">) {
  return `${item.type}:${item.id}:${item.seasonNumber}:${item.episodeNumber}`;
}

function cloudProgress(entry: WatchProgressEntry, userId: string, profileId: string) {
  return {
    user_id: userId,
    profile_id: profileId,
    tmdb_id: entry.id,
    media_type: entry.type,
    season_number: entry.seasonNumber,
    episode_number: entry.episodeNumber,
    title: entry.title,
    poster_path: entry.poster_path,
    progress_seconds: entry.progressSeconds,
    duration_seconds: entry.durationSeconds,
    completed: entry.completed,
    updated_at: entry.updatedAt,
  };
}

async function hashPin(pin: string, salt: string) {
  const bytes = new TextEncoder().encode(`${salt}:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function newSalt() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function isProfile(value: unknown): value is UserProfile {
  if (!value || typeof value !== "object") return false;
  const profile = value as Partial<UserProfile>;
  return typeof profile.id === "string" && typeof profile.name === "string" && Number.isInteger(profile.avatar);
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [profileDialogMode, setProfileDialogMode] = useState<"profiles" | "manage">("profiles");
  const [accountDialogOpen, setAccountDialogOpen] = useState(false);
  const [tmdbSettingsOpen, setTmdbSettingsOpen] = useState(false);
  const [watchlist, setWatchlist] = useState<SavedMedia[]>([]);
  const [continueWatching, setContinueWatching] = useState<SavedMedia[]>([]);
  const [progressEntries, setProgressEntries] = useState<WatchProgressEntry[]>([]);
  const [autoNext, setAutoNext] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState("");
  const syncedUserId = useRef<string | null>(null);
  const supabase = getSupabaseBrowserClient();

  useEffect(() => {
    try {
      const storedProfiles = localStorage.getItem(PROFILE_KEY);
      let restoredProfiles: UserProfile[] = [];
      if (storedProfiles) {
        const parsed: unknown = JSON.parse(storedProfiles);
        if (Array.isArray(parsed)) restoredProfiles = parsed.filter(isProfile).slice(0, 5);
      }

      const storedActive = localStorage.getItem(ACTIVE_PROFILE_KEY);
      const activeId = restoredProfiles.some((profile) => profile.id === storedActive) ? storedActive : null;
      setProfiles(restoredProfiles);
      setActiveProfileId(activeId);
      if (activeId) {
        const data = readProfileData(activeId);
        setWatchlist(data.watchlist);
        setContinueWatching(data.continueWatching);
        setProgressEntries(data.progressEntries);
        setAutoNext(data.autoNext);
      } else if (restoredProfiles.length === 0) {
        const oldWatchlist = localStorage.getItem(LEGACY_WATCHLIST_KEY);
        const oldProgress = localStorage.getItem(LEGACY_PROGRESS_KEY);
        if (oldWatchlist || oldProgress) {
          const defaultProfile = { id: crypto.randomUUID(), name: "Guest", avatar: 0 };
          const legacyContinue = oldProgress ? JSON.parse(oldProgress) as SavedMedia[] : [];
          const data: ProfileData = {
            watchlist: oldWatchlist ? JSON.parse(oldWatchlist) as SavedMedia[] : [],
            continueWatching: legacyContinue,
            progressEntries: legacyContinue.map(normalizeProgress),
            autoNext: localStorage.getItem("flixy-auto-next") === "true",
          };
          localStorage.setItem(PROFILE_KEY, JSON.stringify([defaultProfile]));
          localStorage.setItem(profileDataKey(defaultProfile.id), JSON.stringify(data));
          localStorage.removeItem(LEGACY_WATCHLIST_KEY);
          localStorage.removeItem(LEGACY_PROGRESS_KEY);
          setProfiles([defaultProfile]);
        }
      }
    } catch (error) {
      console.error("Could not restore Flixy profiles.", error);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        console.error("Could not restore the cloud session.", error);
        setCloudSyncStatus(error.message);
        return;
      }
      setUser(data.session?.user || null);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user || null);
      if (event === "PASSWORD_RECOVERY") setAccountDialogOpen(true);
    });
    return () => subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (hydrated) localStorage.setItem(PROFILE_KEY, JSON.stringify(profiles));
  }, [hydrated, profiles]);

  useEffect(() => {
    if (!hydrated) return;
    if (activeProfileId) localStorage.setItem(ACTIVE_PROFILE_KEY, activeProfileId);
    else localStorage.removeItem(ACTIVE_PROFILE_KEY);
  }, [activeProfileId, hydrated]);

  useEffect(() => {
    if (!hydrated || !activeProfileId) return;
    try {
      localStorage.setItem(profileDataKey(activeProfileId), JSON.stringify({ watchlist, continueWatching, progressEntries, autoNext }));
    } catch (error) {
      console.error("Could not save this profile's Flixy data.", error);
    }
  }, [activeProfileId, autoNext, continueWatching, hydrated, progressEntries, watchlist]);

  useEffect(() => {
    if (!hydrated || !user || !supabase) {
      if (!user) syncedUserId.current = null;
      return;
    }
    if (syncedUserId.current === user.id) return;
    syncedUserId.current = user.id;
    let active = true;

    async function syncAccount() {
      setCloudSyncStatus("Syncing local profile data…");
      try {
        const { data: cloudProfileData, error: profileError } = await supabase!
          .from("profiles")
          .select("id,name,avatar_url,avatar_index,pin_hash")
          .eq("user_id", user!.id);
        if (profileError) throw profileError;
        const cloudProfiles = (cloudProfileData || []) as CloudProfileRow[];
        const mergedProfiles = new Map(profiles.map((profile) => [profile.id, profile]));
        cloudProfiles.forEach((row) => {
          const local = mergedProfiles.get(row.id);
          mergedProfiles.set(row.id, {
            id: row.id,
            name: row.name,
            avatar: local?.avatar ?? row.avatar_index ?? 0,
            avatarUrl: row.avatar_url || local?.avatarUrl,
            ...fromCloudPin(row.pin_hash),
          });
        });
        if (!mergedProfiles.size) {
          const profile: UserProfile = { id: crypto.randomUUID(), name: "Guest", avatar: 0 };
          mergedProfiles.set(profile.id, profile);
        }
        const accountProfiles = [...mergedProfiles.values()].slice(0, 5);
        const profileRows = accountProfiles.map((profile) => ({
          id: profile.id,
          user_id: user!.id,
          name: profile.name,
          avatar_url: profile.avatarUrl || null,
          avatar_index: profile.avatar,
          pin_hash: profilePinValue(profile),
          updated_at: new Date().toISOString(),
        }));
        const { error: saveProfilesError } = await supabase!.from("profiles").upsert(profileRows, { onConflict: "id" });
        if (saveProfilesError) throw saveProfilesError;

        for (const profile of accountProfiles) {
          const data = readProfileData(profile.id);
          if (data.watchlist.length) {
            const { error } = await supabase!.from("watchlist").upsert(data.watchlist.map((item) => ({
              user_id: user!.id,
              profile_id: profile.id,
              tmdb_id: item.id,
              media_type: item.type,
              title: item.title,
              poster_path: item.poster_path,
            })), { onConflict: "profile_id,tmdb_id,media_type" });
            if (error) throw error;
          }
          if (data.progressEntries.length) {
            const { error } = await supabase!.from("watch_progress").upsert(
              data.progressEntries.map((entry) => cloudProgress(entry, user!.id, profile.id)),
              { onConflict: "profile_id,tmdb_id,media_type,season_number,episode_number" },
            );
            if (error) throw error;
          }
        }

        const [{ data: remoteWatchlist, error: watchlistError }, { data: remoteProgress, error: progressError }] = await Promise.all([
          supabase!.from("watchlist").select("profile_id,tmdb_id,media_type,title,poster_path,added_at").eq("user_id", user!.id),
          supabase!.from("watch_progress").select("profile_id,tmdb_id,media_type,season_number,episode_number,title,poster_path,progress_seconds,duration_seconds,completed,updated_at").eq("user_id", user!.id),
        ]);
        if (watchlistError) throw watchlistError;
        if (progressError) throw progressError;
        const cloudWatchlist = (remoteWatchlist || []) as CloudWatchlistRow[];
        const cloudProgressRows = (remoteProgress || []) as CloudProgressRow[];
        const activeId = localStorage.getItem(ACTIVE_PROFILE_KEY);
        const selectedId = accountProfiles.some((profile) => profile.id === activeId) ? activeId! : accountProfiles[0].id;
        const byProfile = new Map<string, ProfileData>();
        accountProfiles.forEach((profile) => {
          const localData = readProfileData(profile.id);
          const localItems = localData.watchlist;
          const remoteItems = cloudWatchlist.filter((row) => row.profile_id === profile.id).map((row) => {
            const local = localItems.find((item) => item.id === row.tmdb_id && item.type === row.media_type);
            return {
              ...(local || { id: row.tmdb_id, type: row.media_type, overview: "", backdrop_path: null, vote_average: 0 }),
              title: row.title,
              poster_path: row.poster_path,
            } as SavedMedia;
          });
          const localEntries = localData.progressEntries;
          const remoteEntries = cloudProgressRows.filter((row) => row.profile_id === profile.id).map((row) => {
            const local = localEntries.find((entry) => progressKey(entry) === `${row.media_type}:${row.tmdb_id}:${row.season_number}:${row.episode_number}`);
            const durationSeconds = Number(row.duration_seconds) || local?.durationSeconds || 0;
            const progressSeconds = Number(row.progress_seconds) || 0;
            return normalizeProgress({
              ...(local || { id: row.tmdb_id, type: row.media_type, title: row.title, overview: "", poster_path: row.poster_path, backdrop_path: null, vote_average: 0 }),
              progressSeconds,
              durationSeconds,
              seasonNumber: row.season_number,
              episodeNumber: row.episode_number,
              progress: durationSeconds ? Math.min(100, Math.round(progressSeconds / durationSeconds * 100)) : local?.progress,
              completed: row.completed,
              updatedAt: row.updated_at,
            } as SavedMedia);
          });
          const mergedWatchlist = mergeByKey(localItems, remoteItems, (item) => `${item.type}:${item.id}`);
          const mergedProgress = mergeByKey(localEntries, remoteEntries, progressKey, (item) => item.updatedAt);
          const latest = new Map<string, WatchProgressEntry>();
          mergedProgress.filter((entry) => !entry.completed).forEach((entry) => {
            const key = `${entry.type}:${entry.id}`;
            const current = latest.get(key);
            if (!current || entry.updatedAt > current.updatedAt) latest.set(key, entry);
          });
          const mergedData: ProfileData = {
            watchlist: mergedWatchlist,
            continueWatching: [...latest.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
            progressEntries: mergedProgress,
            autoNext: localData.autoNext,
          };
          localStorage.setItem(profileDataKey(profile.id), JSON.stringify(mergedData));
          byProfile.set(profile.id, mergedData);
        });
        if (!active) return;
        setProfiles(accountProfiles);
        setActiveProfileId(selectedId);
        const data = byProfile.get(selectedId)!;
        setWatchlist(data.watchlist);
        setContinueWatching(data.continueWatching);
        setProgressEntries(data.progressEntries);
        setAutoNext(data.autoNext);
        setCloudSyncStatus("Synced to your account");
      } catch (error) {
        if (!active) return;
        console.error("Could not sync Flixy data with Supabase.", error);
        setCloudSyncStatus(error instanceof Error ? error.message : "Cloud sync failed.");
        syncedUserId.current = null;
      }
    }

    void syncAccount();
    return () => { active = false; };
  }, [hydrated, profiles, supabase, user]);

  useEffect(() => {
    if (!hydrated || !user || !supabase) return;
    const activeProfile = profiles.find((item) => item.id === activeProfileId);
    const timer = window.setTimeout(() => {
      void (async () => {
        const { error: profileError } = await supabase.from("profiles").upsert(profiles.map((profile) => ({
          id: profile.id,
          user_id: user.id,
          name: profile.name,
          avatar_url: profile.avatarUrl || null,
          avatar_index: profile.avatar,
          pin_hash: profilePinValue(profile),
          updated_at: new Date().toISOString(),
        })), { onConflict: "id" });
        if (profileError) throw profileError;
        if (activeProfileId && activeProfile && watchlist.length) {
          const { error } = await supabase.from("watchlist").upsert(watchlist.map((item) => ({
            user_id: user.id,
            profile_id: activeProfileId,
            tmdb_id: item.id,
            media_type: item.type,
            title: item.title,
            poster_path: item.poster_path,
          })), { onConflict: "profile_id,tmdb_id,media_type" });
          if (error) throw error;
        }
        if (activeProfileId && activeProfile && progressEntries.length) {
          const { error } = await supabase.from("watch_progress").upsert(
            progressEntries.map((entry) => cloudProgress(entry, user.id, activeProfileId)),
            { onConflict: "profile_id,tmdb_id,media_type,season_number,episode_number" },
          );
          if (error) throw error;
        }
        setCloudSyncStatus("Synced to your account");
      })().catch((error: unknown) => {
        console.error("Could not save Flixy changes to Supabase.", error);
        setCloudSyncStatus(error instanceof Error ? error.message : "Cloud sync failed.");
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [activeProfileId, hydrated, profiles, progressEntries, supabase, user, watchlist]);

  const activeProfile = profiles.find((profile) => profile.id === activeProfileId) || null;

  const openProfileSwitcher = useCallback((mode: "profiles" | "manage" = "profiles") => {
    setProfileDialogMode(mode);
    setProfileDialogOpen(true);
  }, []);
  const closeProfileSwitcher = useCallback(() => {
    if (activeProfileId) setProfileDialogOpen(false);
  }, [activeProfileId]);
  const openAuthDialog = useCallback(() => setAccountDialogOpen(true), []);
  const closeAuthDialog = useCallback(() => setAccountDialogOpen(false), []);
  const openTmdbSettings = useCallback(() => setTmdbSettingsOpen(true), []);
  const closeTmdbSettings = useCallback(() => setTmdbSettingsOpen(false), []);
  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, [supabase]);

  const createProfile = useCallback(async (name: string, avatar: number, pin?: string) => {
    if (profiles.length >= 5) throw new Error("You can create up to five profiles.");
    const profile: UserProfile = { id: crypto.randomUUID(), name: name.trim(), avatar };
    if (pin) {
      profile.pinSalt = newSalt();
      profile.pinHash = await hashPin(pin, profile.pinSalt);
    }
    setProfiles((current) => [...current, profile]);
    if (!activeProfileId) {
      setWatchlist([]);
      setContinueWatching([]);
      setProgressEntries([]);
      setAutoNext(false);
      setActiveProfileId(profile.id);
      setProfileDialogOpen(false);
    }
    return profile;
  }, [activeProfileId, profiles.length]);

  const selectProfile = useCallback(async (id: string, pin = "") => {
    const profile = profiles.find((item) => item.id === id);
    if (!profile) return false;
    if (profile.pinHash && profile.pinSalt && await hashPin(pin, profile.pinSalt) !== profile.pinHash) return false;
    const data = readProfileData(id);
    setWatchlist(data.watchlist);
    setContinueWatching(data.continueWatching);
    setProgressEntries(data.progressEntries);
    setAutoNext(data.autoNext);
    setActiveProfileId(id);
    setProfileDialogOpen(false);
    return true;
  }, [profiles]);

  const updateProfile = useCallback(async (id: string, name: string, avatar: number, pin?: string, avatarUrl?: string) => {
    const salt = pin ? newSalt() : undefined;
    const pinHash = pin && salt ? await hashPin(pin, salt) : undefined;
    setProfiles((current) => current.map((profile) => profile.id === id
      ? {
        ...profile,
        name: name.trim(),
        avatar,
        ...(avatarUrl !== undefined ? { avatarUrl } : {}),
        ...(pinHash && salt ? { pinHash, pinSalt: salt } : {}),
      }
      : profile));
  }, []);

  const clearProfilePin = useCallback((id: string) => {
    setProfiles((current) => current.map((profile) => {
      if (profile.id !== id) return profile;
      const { pinHash: _pinHash, pinSalt: _pinSalt, ...unlocked } = profile;
      return unlocked;
    }));
  }, []);

  const deleteProfile = useCallback((id: string) => {
    if (profiles.length <= 1) return;
    setProfiles((current) => current.filter((profile) => profile.id !== id));
    try {
      localStorage.removeItem(profileDataKey(id));
    } catch (error) {
      console.error("Could not remove this profile's local data.", error);
    }
    if (user && supabase) {
      void supabase.from("profiles").delete().eq("id", id).then(({ error }) => {
        if (error) {
          console.error("Could not delete the cloud profile.", error);
          setCloudSyncStatus(error.message);
        }
      });
    }
    if (activeProfileId === id) {
      setActiveProfileId(null);
      setWatchlist([]);
      setContinueWatching([]);
      setProgressEntries([]);
      setAutoNext(false);
    }
  }, [activeProfileId, profiles.length, supabase, user]);

  const isSaved = useCallback((id: number, type: MediaType) =>
    watchlist.some((item) => item.id === id && item.type === type), [watchlist]);

  const toggleWatchlist = useCallback((media: Media, type: MediaType) => {
    const item = toSaved(media, type);
    const removing = watchlist.some((saved) => saved.id === item.id && saved.type === type);
    setWatchlist((current) => removing
      ? current.filter((saved) => !(saved.id === item.id && saved.type === type))
      : [item, ...current]);
    if (removing && user && supabase && activeProfileId) {
      void supabase.from("watchlist").delete()
        .eq("profile_id", activeProfileId).eq("tmdb_id", item.id).eq("media_type", type)
        .then(({ error }) => {
          if (error) {
            console.error("Could not remove the cloud watchlist item.", error);
            setCloudSyncStatus(error.message);
          }
        });
    }
  }, [activeProfileId, supabase, user, watchlist]);

  const saveProgress = useCallback((media: Media, type: MediaType, progressSeconds: number, durationSeconds: number, seasonNumber = 0, episodeNumber = 0) => {
    const duration = Math.max(0, Math.floor(durationSeconds));
    const progress = Math.min(duration || Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(progressSeconds)));
    const completed = duration > 0 && progress / duration >= 0.9;
    const updatedAt = new Date().toISOString();
    const item = {
      ...toSaved(media, type),
      progress: duration ? Math.min(100, Math.round(progress / duration * 100)) : 0,
      progressSeconds: progress,
      durationSeconds: duration,
      seasonNumber: type === "tv" ? seasonNumber : 0,
      episodeNumber: type === "tv" ? episodeNumber : 0,
      completed,
      updatedAt,
    };
    const entry = normalizeProgress(item);
    setProgressEntries((current) => [
      entry,
      ...current.filter((saved) => progressKey(saved) !== progressKey(entry)),
    ]);
    setContinueWatching((current) => completed
      ? current.filter((saved) => !(saved.id === item.id && saved.type === type))
      : [item, ...current.filter((saved) => !(saved.id === item.id && saved.type === type))]);
    if (activeProfileId) {
      try {
        const data = readProfileData(activeProfileId);
        const nextEntries = [entry, ...data.progressEntries.filter((saved) => progressKey(saved) !== progressKey(entry))];
        const nextContinueWatching = completed
          ? data.continueWatching.filter((saved) => !(saved.id === item.id && saved.type === type))
          : [item, ...data.continueWatching.filter((saved) => !(saved.id === item.id && saved.type === type))];
        localStorage.setItem(profileDataKey(activeProfileId), JSON.stringify({
          ...data,
          progressEntries: nextEntries,
          continueWatching: nextContinueWatching,
        }));
      } catch (error) {
        console.error("Could not immediately persist playback progress.", error);
      }
    }
    if (user && supabase && activeProfileId) {
      void supabase.from("watch_progress").upsert(
        cloudProgress(entry, user.id, activeProfileId),
        { onConflict: "profile_id,tmdb_id,media_type,season_number,episode_number" },
      ).then(({ error }) => {
        if (error) {
          console.error("Could not immediately sync playback progress.", error);
          setCloudSyncStatus(error.message);
        }
      });
    }
  }, [activeProfileId, supabase, user]);

  const value = useMemo(() => ({
    profiles, activeProfile, hydrated, profileDialogOpen, profileDialogMode, accountDialogOpen,
    user, cloudConfigured: Boolean(supabase), cloudSyncStatus, openAuthDialog, closeAuthDialog, signOut,
    openTmdbSettings, watchlist, continueWatching, progressEntries, autoNext,
    openProfileSwitcher, closeProfileSwitcher, createProfile, selectProfile, updateProfile, clearProfilePin, deleteProfile,
    isSaved, toggleWatchlist, saveProgress, setAutoNext,
  }), [
    profiles, activeProfile, hydrated, profileDialogOpen, profileDialogMode, accountDialogOpen, user, supabase, cloudSyncStatus,
    openAuthDialog, closeAuthDialog, signOut, openTmdbSettings, watchlist, continueWatching, progressEntries, autoNext,
    openProfileSwitcher, closeProfileSwitcher, createProfile, selectProfile, updateProfile, clearProfilePin, deleteProfile,
    isSaved, toggleWatchlist, saveProgress,
  ]);

  return (
    <AppContext.Provider value={value}>
      {children}
      <AccountDialog />
      <TmdbKeyDialog open={tmdbSettingsOpen} onClose={closeTmdbSettings} />
    </AppContext.Provider>
  );
}

export function useAppStore() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useAppStore must be used within AppProviders.");
  return context;
}
