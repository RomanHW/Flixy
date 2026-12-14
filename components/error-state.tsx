"use client";

import { Film, KeyRound } from "lucide-react";
import { useAppStore } from "@/components/app-providers";

export function ErrorState({ message, compact = false }: { message: string; compact?: boolean }) {
  const { openTmdbSettings } = useAppStore();
  const missingKey = message.includes("TMDB API key");
  return (
    <div className={`flex ${compact ? "min-h-36" : "min-h-[45vh]"} flex-col items-center justify-center px-6 text-center`}>
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-violet-300">
        {missingKey ? <KeyRound size={20} /> : <Film size={20} />}
      </div>
      <h2 className="text-lg font-semibold text-white">{missingKey ? "Connect your TMDB key" : "Couldn’t load titles"}</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-zinc-400">{message}</p>
      {missingKey && <button onClick={openTmdbSettings} className="mt-4 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-400">Add TMDB key</button>}
      {missingKey && <p className="mt-3 rounded-lg bg-white/[0.04] px-3 py-2 font-mono text-xs text-violet-200">.env.local → NEXT_PUBLIC_TMDB_API_KEY=…</p>}
    </div>
  );
}
