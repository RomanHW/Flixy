"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Media, MediaType } from "@/lib/tmdb";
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
}

export interface UserProfile {
  id: string;
  name: string;
  avatar: number;
  pinHash?: string;
  pinSalt?: string;
}

interface ProfileData {
  watchlist: SavedMedia[];
  continueWatching: SavedMedia[];
  autoNext: boolean;
}

interface AppContextValue {
  profiles: UserProfile[];
  activeProfile: UserProfile | null;
  hydrated: boolean;
  profileDialogOpen: boolean;
  profileDialogMode: "profiles" | "manage";
  openTmdbSettings: () => void;
  watchlist: SavedMedia[];
  continueWatching: SavedMedia[];
  autoNext: boolean;
  openProfileSwitcher: (mode?: "profiles" | "manage") => void;
  closeProfileSwitcher: () => void;
  createProfile: (name: string, avatar: number, pin?: string) => Promise<UserProfile>;
  selectProfile: (id: string, pin?: string) => Promise<boolean>;
  updateProfile: (id: string, name: string, avatar: number, pin?: string) => Promise<void>;
  clearProfilePin: (id: string) => void;
  deleteProfile: (id: string) => void;
  isSaved: (id: number, type: MediaType) => boolean;
  toggleWatchlist: (media: Media, type: MediaType) => void;
  saveProgress: (media: Media, type: MediaType, progress: number) => void;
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

function readProfileData(id: string): ProfileData {
  try {
    const stored = localStorage.getItem(profileDataKey(id));
    if (stored) {
      const data = JSON.parse(stored) as Partial<ProfileData>;
      return {
        watchlist: Array.isArray(data.watchlist) ? data.watchlist : [],
        continueWatching: Array.isArray(data.continueWatching) ? data.continueWatching : [],
        autoNext: Boolean(data.autoNext),
      };
    }
  } catch (error) {
    console.error("Could not restore this profile's Flixy data.", error);
  }
  return { watchlist: [], continueWatching: [], autoNext: false };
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
  const [tmdbSettingsOpen, setTmdbSettingsOpen] = useState(false);
  const [watchlist, setWatchlist] = useState<SavedMedia[]>([]);
  const [continueWatching, setContinueWatching] = useState<SavedMedia[]>([]);
  const [autoNext, setAutoNext] = useState(false);
  const [hydrated, setHydrated] = useState(false);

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
        setAutoNext(data.autoNext);
      } else if (restoredProfiles.length === 0) {
        const oldWatchlist = localStorage.getItem(LEGACY_WATCHLIST_KEY);
        const oldProgress = localStorage.getItem(LEGACY_PROGRESS_KEY);
        if (oldWatchlist || oldProgress) {
          const defaultProfile = { id: crypto.randomUUID(), name: "Guest", avatar: 0 };
          const data = {
            watchlist: oldWatchlist ? JSON.parse(oldWatchlist) as SavedMedia[] : [],
            continueWatching: oldProgress ? JSON.parse(oldProgress) as SavedMedia[] : [],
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
      localStorage.setItem(profileDataKey(activeProfileId), JSON.stringify({ watchlist, continueWatching, autoNext }));
    } catch (error) {
      console.error("Could not save this profile's Flixy data.", error);
    }
  }, [activeProfileId, autoNext, continueWatching, hydrated, watchlist]);

  const activeProfile = profiles.find((profile) => profile.id === activeProfileId) || null;

  const openProfileSwitcher = useCallback((mode: "profiles" | "manage" = "profiles") => {
    setProfileDialogMode(mode);
    setProfileDialogOpen(true);
  }, []);
  const closeProfileSwitcher = useCallback(() => {
    if (activeProfileId) setProfileDialogOpen(false);
  }, [activeProfileId]);
  const openTmdbSettings = useCallback(() => setTmdbSettingsOpen(true), []);
  const closeTmdbSettings = useCallback(() => setTmdbSettingsOpen(false), []);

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
    setAutoNext(data.autoNext);
    setActiveProfileId(id);
    setProfileDialogOpen(false);
    return true;
  }, [profiles]);

  const updateProfile = useCallback(async (id: string, name: string, avatar: number, pin?: string) => {
    const salt = pin ? newSalt() : undefined;
    const pinHash = pin && salt ? await hashPin(pin, salt) : undefined;
    setProfiles((current) => current.map((profile) => profile.id === id
      ? { ...profile, name: name.trim(), avatar, ...(pinHash && salt ? { pinHash, pinSalt: salt } : {}) }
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
    if (activeProfileId === id) {
      setActiveProfileId(null);
      setWatchlist([]);
      setContinueWatching([]);
      setAutoNext(false);
    }
  }, [activeProfileId, profiles.length]);

  const isSaved = useCallback((id: number, type: MediaType) =>
    watchlist.some((item) => item.id === id && item.type === type), [watchlist]);

  const toggleWatchlist = useCallback((media: Media, type: MediaType) => {
    const item = toSaved(media, type);
    setWatchlist((current) => current.some((saved) => saved.id === item.id && saved.type === type)
      ? current.filter((saved) => !(saved.id === item.id && saved.type === type))
      : [item, ...current]);
  }, []);

  const saveProgress = useCallback((media: Media, type: MediaType, progress: number) => {
    const item = { ...toSaved(media, type), progress };
    setContinueWatching((current) => [item, ...current.filter((saved) => !(saved.id === item.id && saved.type === type))]);
  }, []);

  const value = useMemo(() => ({
    profiles, activeProfile, hydrated, profileDialogOpen, profileDialogMode, openTmdbSettings, watchlist, continueWatching, autoNext,
    openProfileSwitcher, closeProfileSwitcher, createProfile, selectProfile, updateProfile, clearProfilePin, deleteProfile,
    isSaved, toggleWatchlist, saveProgress, setAutoNext,
  }), [
    profiles, activeProfile, hydrated, profileDialogOpen, profileDialogMode, openTmdbSettings, watchlist, continueWatching, autoNext,
    openProfileSwitcher, closeProfileSwitcher, createProfile, selectProfile, updateProfile, clearProfilePin, deleteProfile,
    isSaved, toggleWatchlist, saveProgress,
  ]);

  return (
    <AppContext.Provider value={value}>
      {children}
      <TmdbKeyDialog open={tmdbSettingsOpen} onClose={closeTmdbSettings} />
    </AppContext.Provider>
  );
}

export function useAppStore() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useAppStore must be used within AppProviders.");
  return context;
}
