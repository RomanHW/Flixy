# Flixy

A dark, responsive movie, TV and anime discovery catalog built with Next.js, TypeScript, Tailwind CSS, Framer Motion and TMDB.

## Get started

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env.local`.
3. Create a TMDB API key at [the TMDB developer portal](https://www.themoviedb.org/settings/api) and set `NEXT_PUBLIC_TMDB_API_KEY` in `.env.local`.
4. Optionally add one or more comma-separated self-hosted stream URL templates to `NEXT_PUBLIC_STREAM_URLS`. HLS `.m3u8` and browser-playable video URLs are supported. The `{id}`, `{season}`, and `{episode}` placeholders are replaced for the selected title/episode. Your stream host must allow playback from this app's origin.
5. Run `npm install`, then `npm run dev`, and open `http://localhost:3000`.

The app falls back to the official YouTube trailer when no custom stream URL is configured. A TMDB key can be configured in `.env.local` for web builds or entered in Flixy settings at runtime. TMDB keys are public client credentials; use a restricted key.

## Windows desktop installer

The Electron wrapper runs the production Next.js server locally and opens Flixy in a desktop window. To build a 64-bit Windows installer:

1. No `.env.local` TMDB key is required; you will enter a key in Flixy settings after installing.
2. Run `npm install` in the project root.
3. Run `npm run desktop:installer`.
4. Find `Flixy Setup 1.0.0.exe` in `dist-desktop`.

The installer command installs its isolated Electron packaging dependency automatically and builds without embedding a local TMDB key; enter a key in Flixy settings after installing. The installer is unsigned, so Windows may show a SmartScreen warning. User profiles and the TMDB key remain on the device.

## Features

- Home spotlight, trending/popular/top-rated rows, and a daily top-ten layout.
- Live TMDB multi-search and filterable movie, TV and anime catalog.
- Title pages with cast, recommendations, season/episode metadata, YouTube trailers, and optional HLS playback.
- Up to five local profiles with preset avatars, optional four-digit PINs, and profile-scoped watchlists, viewing progress and Auto-next preferences. PINs are salted and hashed with Web Crypto; profile data stays in this browser.
- Peer-to-peer Watch Parties with shareable six-character room codes, playback synchronization, live chat, participant names and emoji reactions. PeerJS uses its public signaling service by default; media playback is not relayed through it.
- PWA manifest, installable app icon and an offline shell fallback.

TMDB supplies discovery metadata and images, and YouTube supplies official trailers when available. TMDB does not provide movie or episode streams; configure your own permitted media source with `NEXT_PUBLIC_STREAM_URLS` if you need direct playback. This product uses the TMDB API but is not endorsed or certified by TMDB.
