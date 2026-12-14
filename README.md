# Flixy

A dark, responsive movie, TV and anime discovery catalog built with Next.js, TypeScript, Tailwind CSS, Framer Motion and TMDB.

## Get started

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env.local`.
3. Create a TMDB API key at [the TMDB developer portal](https://www.themoviedb.org/settings/api) and set `NEXT_PUBLIC_TMDB_API_KEY` in `.env.local`.
4. Optionally add one or more comma-separated self-hosted stream URL templates to `NEXT_PUBLIC_STREAM_URLS`. HLS `.m3u8` and browser-playable video URLs are supported. The `{id}`, `{season}`, and `{episode}` placeholders are replaced for the selected title/episode. Your stream host must allow playback from this app's origin.
5. Run `npm install`, then `npm run dev`, and open `http://localhost:3000`.

The app falls back to the official YouTube trailer when no custom stream URL is configured. The API key uses the `NEXT_PUBLIC_` prefix as requested, so it is included in client-side requests; use a restricted TMDB key.

## Features

- Home spotlight, trending/popular/top-rated rows, and a daily top-ten layout.
- Live TMDB multi-search and filterable movie, TV and anime catalog.
- Title pages with cast, recommendations, season/episode metadata, YouTube trailers, and optional HLS playback.
- Up to five local profiles with preset avatars, optional four-digit PINs, and profile-scoped watchlists, viewing progress and Auto-next preferences. PINs are salted and hashed with Web Crypto; profile data stays in this browser.
- Peer-to-peer Watch Parties with shareable six-character room codes, playback synchronization, live chat, participant names and emoji reactions. PeerJS uses its public signaling service by default; media playback is not relayed through it.
- PWA manifest, installable app icon and an offline shell fallback.

TMDB supplies discovery metadata and images, and YouTube supplies official trailers when available. TMDB does not provide movie or episode streams; configure your own permitted media source with `NEXT_PUBLIC_STREAM_URLS` if you need direct playback. This product uses the TMDB API but is not endorsed or certified by TMDB.
