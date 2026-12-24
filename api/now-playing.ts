/* The track playing now, or the last one played. Asks Spotify when its three SPOTIFY_ variables are
   set, then ListenBrainz when LISTENBRAINZ_USER is; .env.example says how to get them. Whatever
   goes wrong, the answer is an empty object and the page simply leaves the live line out. */
declare const process: { env: Record<string, string | undefined> };

interface NowPlaying { playing: boolean; track: string; artist: string; url: string; playedAt: string | null }

const text = (v: unknown) => typeof v === 'string' ? v.trim().slice(0, 300) : '';
const link = (v: unknown) => { try { const u = new URL(text(v)); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : ''; } catch { return ''; } };

const LIMIT = 6000;     // for the whole answer; the page itself gives up after 8 seconds

/* Kept while the function stays warm. An access token lasts an hour, the refresh token 180 days. */
let pass = { token: '', until: 0 }, quietUntil = 0;

async function spotifyPass(signal: AbortSignal) {
    const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: refresh } = process.env;
    if (!id?.trim() || !secret?.trim() || !refresh?.trim()) return '';
    if (Date.now() < pass.until) return pass.token;
    const res = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST', signal,
        headers: { Authorization: `Basic ${btoa(`${id.trim()}:${secret.trim()}`)}` },
        body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh.trim() }),
    });
    if (!res.ok) { console.warn(`Spotify refused the sign-in (${res.status}). SPOTIFY_REFRESH_TOKEN may need renewing.`); return ''; }
    const got = await res.json(), token = typeof got?.access_token === 'string' ? got.access_token : '';
    if (token) pass = { token, until: Date.now() + (Number(got.expires_in) || 0) * 1000 - 60_000 };
    return token;
}

async function spotify(signal: AbortSignal): Promise<NowPlaying | undefined> {
    if (Date.now() < quietUntil) return;
    const token = await spotifyPass(signal);
    if (!token) return;
    const ask = async (what: string) => {
        const res = await fetch(`https://api.spotify.com/v1/me/player/${what}`, { signal, headers: { Authorization: `Bearer ${token}` } });
        if (res.status === 401) pass = { token: '', until: 0 };
        if (res.status === 429) quietUntil = Date.now() + (Number(res.headers.get('Retry-After')) || 3600) * 1000;
        return res.status === 200 ? res.json() : undefined;     // 204 is nothing playing
    };
    const shape = (t: any, playing: boolean, at: unknown): NowPlaying | undefined => {
        const track = text(t?.name), when = Date.parse(text(at));
        if (!track) return;
        const artist = Array.isArray(t.artists) ? t.artists.map((a: any) => text(a?.name)).filter(Boolean).join(', ') : '';
        return { playing, track, artist, url: link(t.external_urls?.spotify), playedAt: when > 0 ? new Date(when).toISOString() : null };
    };
    const now = await ask('currently-playing').catch(() => undefined);
    const found = now?.is_playing === true ? shape(now.item, true, null) : undefined;
    if (found || Date.now() < quietUntil) return found;
    const last = (await ask('recently-played?limit=1'))?.items?.[0];
    return shape(last?.track, false, last?.played_at);
}

async function listen(user: string, what: string, signal: AbortSignal) {
    const res = await fetch(`https://api.listenbrainz.org/1/user/${encodeURIComponent(user)}/${what}`, { signal });
    return res.ok ? (await res.json())?.payload?.listens?.[0] : undefined;
}

async function listenBrainz(signal: AbortSignal): Promise<NowPlaying | undefined> {
    const user = process.env.LISTENBRAINZ_USER?.trim();
    if (!user) return;
    const [now, last] = await Promise.all(['playing-now', 'listens?count=1'].map(what => listen(user, what, signal).catch(() => undefined)));
    const found = now ?? last, meta = found?.track_metadata, info = meta?.additional_info, track = text(meta?.track_name);
    if (!track) return;
    const at = Number(found.listened_at), id = text(info?.recording_mbid ?? meta.mbid_mapping?.recording_mbid);
    const artist = text(meta.artist_name), part = (v: string) => encodeURIComponent(v).replace(/%20/g, '+');
    // ListenBrainz can follow a Last.fm account; those songs come without a link of their own
    const lastfm = /lastfm importer/i.test(text(info?.submission_client)) && artist ? `https://www.last.fm/music/${part(artist)}/_/${part(track)}` : '';
    return {
        playing: !!now, track, artist,
        url: link(info?.spotify_id) || link(info?.origin_url) || link(lastfm) || (id ? link(`https://musicbrainz.org/recording/${id}`) : ''),
        playedAt: !now && at > 0 ? new Date(at * 1000).toISOString() : null,
    };
}

export async function GET() {
    const signal = AbortSignal.timeout(LIMIT);
    const found = await spotify(signal).catch(() => undefined) ?? await listenBrainz(signal).catch(() => undefined);
    return Response.json(found ?? {}, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=30' } });
}
