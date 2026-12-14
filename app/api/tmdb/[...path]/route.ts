const TMDB_API_BASE = "https://api.themoviedb.org/3";
const CACHE_SECONDS = 3600;

export const revalidate = 3600;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  if (!path.length || path.some((segment) => !/^[a-zA-Z0-9_-]+$/.test(segment))) {
    return Response.json({ status_message: "Invalid TMDB path." }, { status: 400 });
  }

  const accessToken = process.env.TMDB_READ_ACCESS_TOKEN?.trim();
  const userApiKey = request.headers.get("x-tmdb-api-key")?.trim();
  if (!accessToken && !userApiKey) {
    return Response.json(
      { status_message: "TMDB is not configured on this server. Configure TMDB_READ_ACCESS_TOKEN." },
      { status: 503 },
    );
  }

  const incomingUrl = new URL(request.url);
  const upstreamUrl = new URL(`${TMDB_API_BASE}/${path.join("/")}`);
  incomingUrl.searchParams.forEach((value, key) => {
    if (key !== "api_key") upstreamUrl.searchParams.append(key, value);
  });
  if (userApiKey) upstreamUrl.searchParams.set("api_key", userApiKey);

  try {
    const upstream = await fetch(upstreamUrl, {
      headers: !userApiKey && accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      redirect: "error",
      next: { revalidate: CACHE_SECONDS },
    });
    const body = await upstream.arrayBuffer();
    return new Response(body, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") || "application/json",
        ...(upstream.ok ? { "Cache-Control": `public, s-maxage=${CACHE_SECONDS}, stale-while-revalidate=60` } : {}),
      },
    });
  } catch (error) {
    console.error("TMDB proxy request failed.", error instanceof Error ? error.name : "UnknownError");
    return Response.json({ status_message: "TMDB could not be reached. Try again shortly." }, { status: 502 });
  }
}
