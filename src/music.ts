/* "Playing now" or "Last played", from /api/now-playing. No data, no line. */
interface Track { playing: boolean; track: string; artist: string; url: string; playedAt: string | null }

const EVERY = 60_000;

function parse(v: unknown): Track | null {
    if (!v || typeof v !== 'object') return null;
    const { playing, track, artist, url, playedAt } = v as Record<string, unknown>;
    if (typeof track !== 'string' || !track.trim()) return null;
    let href = '';
    try { const u = new URL(String(url)); if (u.protocol === 'https:' || u.protocol === 'http:') href = u.href; } catch { /* no link, then */ }
    return { playing: playing === true, track, artist: typeof artist === 'string' ? artist : '', url: href, playedAt: typeof playedAt === 'string' ? playedAt : null };
}

function ago(iso: string | null) {
    const m = iso ? Math.floor((Date.now() - Date.parse(iso)) / 60_000) : NaN;
    if (!Number.isFinite(m)) return '';
    const say = (n: number, unit: string) => `, ${n} ${unit}${n === 1 ? '' : 's'} ago`;
    if (m < 1) return ', just now';
    if (m < 60) return say(m, 'minute');
    if (m < 1440) return say(Math.floor(m / 60), 'hour');
    return say(Math.floor(m / 1440), 'day');
}

function show(t: Track | null) {
    const box = document.getElementById('music')!, [state, track, artist] = [...box.children] as HTMLElement[];
    box.hidden = !t;
    if (!t) return;
    state.textContent = t.playing ? 'Playing now' : `Last played${ago(t.playedAt)}`;
    artist.textContent = t.artist;
    const old = track.querySelector('a');
    if (old && old.href === t.url && old.textContent === t.track) return;     // leave a focused link alone
    if (t.url) { const a = document.createElement('a'); a.href = t.url; a.textContent = t.track; track.replaceChildren(a); } else track.textContent = t.track;
}

/** Asks now, then once a minute while the tab is visible. Reports whether something is playing. */
export function music(onPlaying: (playing: boolean) => void) {
    let timer = 0, last = -EVERY, busy = false;
    const ask = async () => {
        busy = true; last = Date.now();
        let t: Track | null = null;
        try { const r = await fetch('/api/now-playing', { signal: AbortSignal.timeout(8000) }); if (r.ok) t = parse(await r.json()); } catch { /* same as no data */ }
        show(t); onPlaying(!!t?.playing); busy = false; plan();
    };
    const plan = () => { clearTimeout(timer); if (!document.hidden && !busy) timer = window.setTimeout(ask, Math.max(0, last + EVERY - Date.now())); };
    document.addEventListener('visibilitychange', plan);
    plan();
}
