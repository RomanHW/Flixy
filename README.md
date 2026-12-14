# Flixy

A dark, responsive movie, TV and anime discovery catalog built with Next.js, TypeScript, Tailwind CSS, Framer Motion and TMDB.

## Get started

1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env.local`.
3. Set `TMDB_READ_ACCESS_TOKEN` on the Next.js server for automatic catalog access. It is a server-only secret; never rename it with a `NEXT_PUBLIC_` prefix. A personal `NEXT_PUBLIC_TMDB_API_KEY` or a key entered in Settings is optional.
4. Optionally add one or more comma-separated self-hosted stream URL templates to `NEXT_PUBLIC_STREAM_URLS`. HLS `.m3u8` and browser-playable video URLs are supported. The `{id}`, `{season}`, and `{episode}` placeholders are replaced for the selected title/episode. Your stream host must allow playback from this app's origin.
5. Run `npm install`, then `npm run dev`, and open `http://localhost:3000`.

All browser TMDB requests use the same-origin `/api/tmdb/[...path]` proxy. The server attaches the Bearer token and caches GET responses for one hour. The PWA inherits this configuration from its web host. A desktop build does not embed the server token; to use the proxy in a desktop install, configure the server environment that launches it or use the optional local API-key override. A desktop installer cannot safely include a shared private token.

### Cloud accounts and sync

1. Create a Supabase project and configure Email auth and its allowed redirect URLs for your app origin.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local` or the deployment environment. Do not use a service-role key in the app.
3. Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor. It creates the profile/watchlist/progress tables, enables RLS, and creates the public-read `avatars` bucket with owner-only upload policies.

Users can continue with local guest profiles without Supabase. Signing in migrates local profile data and syncs watchlists and episode-level progress to the account. Avatar uploads require a signed-in user and are resized to 256 × 256 before upload.

## Windows desktop installer

The packaged Electron app opens the hosted Flixy site at `https://flixy-nine.vercel.app` (override with `FLIXY_WEB_URL` if you deploy to a different HTTPS domain). Desktop development continues to run the production Next.js server locally. To build a 64-bit Windows installer:

1. Configure `TMDB_READ_ACCESS_TOKEN` and the Supabase public URL/anon key in the hosted Vercel project to enable automatic catalog access and cloud accounts. Never package the TMDB token.
2. Run `npm install` in the project root.
3. Run `npm run desktop:installer`.
4. Find `Flixy Setup 1.1.0.exe` in `dist-desktop`.

The installer command builds without embedding local TMDB credentials. The hosted app uses the server-only token configured in Vercel, or the optional local API-key override. The installer is unsigned, so Windows may show a SmartScreen warning.

## Features

- Home spotlight, trending/popular/top-rated rows, and a daily top-ten layout.
- Live TMDB multi-search and filterable movie, TV and anime catalog.
- Title pages with cast, recommendations, season/episode metadata, YouTube trailers, and optional HLS playback.
- Up to five guest or cloud profiles with preset or uploaded avatars, optional four-digit PINs, and profile-scoped watchlists, viewing progress and Auto-next preferences. PINs are salted and hashed with Web Crypto.
- Optional Supabase email/password accounts, password reset, avatar storage, and cross-device watchlist and episode progress sync.
- Peer-to-peer Watch Parties with shareable six-character room codes, playback synchronization, live chat, participant names and emoji reactions. PeerJS uses its public signaling service by default; media playback is not relayed through it.
- PWA manifest, installable app icon and an offline shell fallback.

TMDB supplies discovery metadata and images, and YouTube supplies official trailers when available. TMDB does not provide movie or episode streams; configure your own permitted media source with `NEXT_PUBLIC_STREAM_URLS` if you need direct playback. This product uses the TMDB API but is not endorsed or certified by TMDB.
