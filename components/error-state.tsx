"use client";

import { Film, KeyRound } from "lucide-react";
import { useAppStore } from "@/components/app-providers";

export function ErrorState({ message, compact = false }: { message: string; compact?: boolean }) {
  const { openTmdbSettings } = useAppStore();
  const missingKey = message.includes("TMDB is not configured on this server") || message.includes("TMDB API key");
  return (
    <div className={`flex ${compact ? "min-h-36" : "min-h-[45vh]"} flex-col items-center justify-center px-6 text-center`}>
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-violet-300">
        {missingKey ? <KeyRound size={20} /> : <Film size={20} />}
      </div>
      <h2 className="text-lg font-semibold text-white">{missingKey ? "TMDB isn’t connected" : "Couldn’t load titles"}</h2>
      <p className="mt-2 max-w-md text-sm leading-6 text-zinc-400">{message}</p>
      {missingKey && <button onClick={openTmdbSettings} className="mt-4 rounded-xl bg-violet-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-400">Use an API key override</button>}
      {missingKey && <p className="mt-3 rounded-lg bg-white/[0.04] px-3 py-2 text-xs text-zinc-300">For automatic catalog access, the app host must set <code className="text-violet-200">TMDB_READ_ACCESS_TOKEN</code>.</p>}
    </div>
  );
}
