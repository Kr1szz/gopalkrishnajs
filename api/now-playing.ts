/* The track playing now, or the last one played, from Last.fm (Spotify scrobbles there).
   Needs LASTFM_USER and LASTFM_API_KEY in the Vercel project settings. Whatever goes wrong,
   the answer is an empty object and the page simply leaves the music line out. */
declare const process: { env: Record<string, string | undefined> };

interface NowPlaying { playing: boolean; track: string; artist: string; url: string; playedAt: string | null }

const text = (v: unknown) => typeof v === 'string' ? v.trim().slice(0, 300) : '';
const link = (v: unknown) => { try { const u = new URL(text(v)); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : ''; } catch { return ''; } };

async function latest(): Promise<NowPlaying | Record<string, never>> {
    const { LASTFM_USER: user, LASTFM_API_KEY: key } = process.env;
    if (!user || !key) return {};
    try {
        const query = new URLSearchParams({ method: 'user.getrecenttracks', user, api_key: key, limit: '1', format: 'json' });
        const res = await fetch(`https://ws.audioscrobbler.com/2.0/?${query}`, { signal: AbortSignal.timeout(4000) });
        if (!res.ok) return {};
        const found = (await res.json())?.recenttracks?.track;
        // one track can arrive as a bare object, and a playing track comes on top of the limit
        const t = Array.isArray(found) ? found[0] : found;
        const track = text(t?.name);
        if (!track) return {};
        const playing = t['@attr']?.nowplaying === 'true', at = Number(t.date?.uts);
        return { playing, track, artist: text(t.artist?.['#text'] ?? t.artist?.name), url: link(t.url), playedAt: !playing && at > 0 ? new Date(at * 1000).toISOString() : null };
    } catch {
        return {};      // never log the error: the request URL holds the key
    }
}

export async function GET() {
    return Response.json(await latest(), { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=30' } });
}
