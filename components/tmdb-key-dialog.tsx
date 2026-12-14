"use client";

import { useEffect, useState } from "react";
import { KeyRound, X } from "lucide-react";
import { clearTmdbApiKey, hasStoredTmdbApiKey, saveTmdbApiKey } from "@/lib/tmdb";

export function TmdbKeyDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [apiKey, setApiKey] = useState("");
  const [hasSavedKey, setHasSavedKey] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setApiKey("");
    setError("");
    setHasSavedKey(hasStoredTmdbApiKey());
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose, open]);

  if (!open) return null;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      saveTmdbApiKey(apiKey);
      window.location.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the TMDB API key.");
    }
  }

  function clearSavedKey() {
    try {
      clearTmdbApiKey();
      window.location.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove the saved TMDB API key.");
    }
  }

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/75 px-4 py-6 backdrop-blur-md">
      <form onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="tmdb-key-title"
        className="w-full max-w-md rounded-3xl border border-white/10 bg-[#111217] p-6 shadow-2xl shadow-black/60">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500/15 text-violet-200"><KeyRound size={18} /></span>
            <h2 id="tmdb-key-title" className="mt-4 text-xl font-bold text-white">TMDB API key override</h2>
            <p className="mt-1 text-sm leading-6 text-zinc-400">A configured server loads the catalog automatically. Add a personal API key only if your server has no TMDB token or you want to override it.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close settings" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-zinc-500 transition hover:bg-white/[.06] hover:text-white"><X size={17} /></button>
        </div>
        <label htmlFor="tmdb-api-key" className="mb-2 block text-xs font-medium text-zinc-300">Optional API key</label>
        <input id="tmdb-api-key" type="password" autoComplete="off" autoCapitalize="none" spellCheck={false}
          value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="Paste your TMDB API key"
          className="h-12 w-full rounded-xl border border-white/10 bg-black/30 px-3 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-violet-400/50" />
        <p className="mt-2 text-xs leading-5 text-zinc-500">Saved only in this app on this device. It is sent through the same-origin proxy and never replaces the server token unless you choose to use it.</p>
        {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
        <div className="mt-5 flex flex-wrap-reverse items-center justify-between gap-3">
          {hasSavedKey
            ? <button type="button" onClick={clearSavedKey} className="min-h-11 rounded-xl px-3 text-sm text-zinc-400 transition hover:bg-white/[.05] hover:text-white">Remove saved key</button>
            : <span />}
          <button type="submit" disabled={!apiKey.trim()} className="min-h-11 rounded-xl bg-violet-500 px-5 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-40">Save key</button>
        </div>
      </form>
    </div>
  );
}
