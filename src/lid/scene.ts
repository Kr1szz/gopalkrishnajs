/* The live lid. On wide screens the camera flies between stops: every .stop has a .spot, and the
   camera is solved so that the stop's sticker lands exactly on it. On phones there is no flight:
   the lid scrolls with the page and each sticker lies where its placeholder is. */
import { describe, go, keys } from '../move';
import { LANDING, MARGIN, SPIN, STICKERS, type Spec } from './catalog';
import { extent, F0, hits, nextFrame, project, Renderer, unproject, visible, type Body, type Cam } from './renderer';
import { stickerBitmap, wearBitmap } from './textures';

interface Sticker extends Body {
    spec: Spec;
    /** where it belongs, and what peel and lift are easing towards */
    hx: number; hy: number; rest: number; tp: number; tl: number;
    moved: boolean; back: boolean;
    /** not pressed down yet: settles the first time it is seen */
    fresh: boolean;
    slot: HTMLElement | null; grip: HTMLButtonElement;
}
interface Stop { el: HTMLElement; id: string; spot: HTMLElement; text: HTMLElement[] }

/** Lid point, lid units across the spot, and how the lid leans. "end" takes its point and size from the asset tag. */
const VIEW: Record<string, { c: [number, number]; w: number; tilt: number; roll: number }> = {
    name: { c: [0, 0], w: 9.7, tilt: .36, roll: .05 },
    uring: { c: [10.2, -6.1], w: 6.1, tilt: .2, roll: -.02 },
    yld: { c: [3.8, -7.75], w: 6.2, tilt: .2, roll: .03 },
    rest: { c: [2.3, .3], w: 25.2, tilt: .1, roll: 0 },
    end: { c: [0, 0], w: 1, tilt: .24, roll: .02 },
};
/** The opening, in seconds: fade up, a bare lid for a beat, then stickers landing faster and faster. */
const OPEN = { first: .84, last: 1.76, flight: .3, end: 2.05 };
/** Most pixels the canvas may have. Beyond this the eye gains little and integrated graphics choke. */
const PIXELS = 3.2e6;
/** Lid units across a phone screen */
const PHONE = 12.6;
const UI = 'a,button,.sheet,.say,figcaption,.off__text';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

interface Flight { s: Sticker; at: number; dx: number; dy: number; turn: number }

/** `opening` is asked at the last moment whether to play the landing. */
export async function scene(canvas: HTMLCanvasElement, onLost: () => void, opening: () => boolean) {
    const wide = matchMedia('(min-width: 821px)');
    const large = innerWidth * Math.min(devicePixelRatio || 1, 2) > 1700;
    // at high density the cut edges are smooth anyway, and multisampling a dense canvas costs more memory than every sticker together
    const R = new Renderer(canvas, { antialias: (devicePixelRatio || 1) < 1.5 });
    const images = STICKERS.map(s => stickerBitmap(s.id, large));
    images.forEach(p => p.catch(() => { }));
    const [hair, scratch] = await Promise.all([wearBitmap('hair', large), wearBitmap('scratch', large)]);
    await R.load(hair, scratch);

    const all: Sticker[] = [], reset = document.querySelector<HTMLButtonElement>('.reset')!;
    for (const [i, spec] of STICKERS.entries()) {
        const image = await images[i];
        await nextFrame();
        const tex = R.sticker(image); image.close();
        const from = spec.peel[1] * (wide.matches ? 1.5 : 2) + (wide.matches ? 0 : .06), slot = document.querySelector<HTMLElement>(`.stk[data-id="${spec.id}"]`), grip = document.createElement('button');
        grip.type = 'button'; grip.className = 'grip'; grip.hidden = true; grip.setAttribute('aria-label', describe(spec.label, spec.goes));
        const s: Sticker = { spec, tex, slot, grip, x: spec.x, y: spec.y, hx: spec.x, hy: spec.y, w: spec.w, rot: spec.rot, pd: spec.peel[0] * Math.PI / 180, rest: spec.peel[1], p: from, tp: from, lift: 0, tl: 0, ext: 0, seed: i * .173, z: 0, moved: false, back: false, fresh: true };
        if (spec.id === SPIN.id) s.spin = [0, SPIN.radius];
        slot?.parentElement?.append(grip);
        all.push(s);
    }

    const stops: Stop[] = [...document.querySelectorAll<HTMLElement>('.stop')].map(el => ({ el, id: el.dataset.stop!, spot: el.querySelector<HTMLElement>('.spot')!, text: [...el.querySelectorAll<HTMLElement>(':scope > .say, :scope > .pin > .say, :scope > .pin figcaption')] }));
    const rest = stops.find(s => s.id === 'rest')!, tag = all.find(s => s.spec.id === 'tag')!;
    const calmText = [...document.querySelectorAll<HTMLElement>('.say, figcaption, .off__text')];
    let W = 1, H = 1, dpr = 1, cap = 2, slow = 0, frames = 0, dirty = true, raf = 0, last = 0, alive = true, playing = false;
    let cam: Cam = { x: 0, y: 0, sx: 0, sy: 0, d: 1, tilt: 0, roll: 0 };
    let show: { t0: number; t: number; flights: Flight[] } | null = null;
    const mouse = { x: .5, y: .5, tx: .5, ty: .5 };

    function layout() {
        W = canvas.clientWidth; H = canvas.clientHeight; dpr = Math.min(devicePixelRatio || 1, cap, Math.max(1, Math.sqrt(PIXELS / (W * H))));
        const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
        const phone = !wide.matches;
        let ppu = W / PHONE, ox = W / 2, oy = 0, cx = 0, cy = 0;
        R.bounds = phone ? [0, 60, -66 / ppu] : [7.4, 17.6, 6.9];
        if (!phone) { const r = rest.spot.getBoundingClientRect(); ppu = r.width / VIEW.rest.w; ox = r.left + r.width / 2; oy = r.top + scrollY + r.height / 2; [cx, cy] = VIEW.rest.c; }
        all.forEach((s, i) => {
            s.z = i * .002;
            let { x, y, w } = s.spec;
            if (phone || s.spec.anchored) {
                const r = s.slot?.getBoundingClientRect();
                if (r?.width) { w = s.slot!.offsetWidth / (1 + 2 * MARGIN) / ppu; x = cx + (r.left + r.width / 2 - ox) / ppu; y = cy - (r.top + scrollY + r.height / 2 - oy) / ppu; }
                else { x = 0; y = 1e5; }     // not part of this layout
            }
            const dx = s.moved ? s.x - s.hx : 0, dy = s.moved ? s.y - s.hy : 0;
            s.hx = x; s.hy = y; s.x = x + dx; s.y = y + dy; s.w = w; s.ext = extent(s);
        });
        dirty = true; wake();
    }

    function pose(s: Stop) {
        const r = s.spot.getBoundingClientRect(), v = VIEW[s.id], ppu = r.width / (s.id === 'end' ? tag.w * 1.04 : v.w);
        let [x, y] = v.c, top = r.top;
        if (s.id === 'end') { x = tag.hx; y = tag.hy; }
        // below the overview the camera slides down the lid along with the page
        if (s === rest && top < 0) { y += top / ppu; top = 0; }
        return { x, y, ld: Math.log(F0 * H / 2 / ppu), sx: (r.left + r.width / 2) / W * 2 - 1, sy: 1 - (top + r.height / 2) / H * 2, tilt: v.tilt, roll: v.roll };
    }

    function solve() {
        if (!wide.matches) {
            const ppu = W / PHONE;
            cam = { x: 0, y: -(scrollY + H / 2) / ppu, sx: 0, sy: 0, d: F0 * H / 2 / ppu, tilt: 0, roll: 0 };
            return;
        }
        let i = 0, t = 0;
        for (let k = 1; k < stops.length; k++) { const u = clamp(1 - (stops[k].el.getBoundingClientRect().top / H - .06) / .88); if (u > 0) { i = k - 1; t = u; } }
        const e = smooth(t), a = pose(stops[i]), b = t > 0 ? pose(stops[i + 1]) : a, m = (k: keyof typeof a) => a[k] + (b[k] - a[k]) * e;
        const hump = stops[i + 1]?.id === 'end' ? 0 : Math.sin(Math.PI * e);
        cam = { x: m('x'), y: m('y'), sx: m('sx'), sy: m('sy'), tilt: m('tilt') + hump * .1 - (mouse.y - .5) * .03, roll: m('roll') + (mouse.x - .5) * .012, d: Math.exp(m('ld') + hump * .2) };
        stops.forEach((s, k) => {
            const o = k === i ? 1 - smooth(clamp(t * 2.6)) : k === i + 1 ? smooth(clamp((t - .62) / .34)) : 0;
            for (const q of s.text) q.style.opacity = o > .999 ? '' : `${o}`;
        });
    }

    /** Text boxes on screen, for the shader to keep clear of scratches. */
    function calm() {
        const out: number[] = [];
        for (const el of calmText) {
            if (out.length === 16) break;
            const r = el.getBoundingClientRect();
            if (r.bottom < -60 || r.top > H + 60 || !r.width || +(el.style.opacity || 1) < .04) continue;
            out.push((r.left + r.width / 2) * dpr, (H - r.top - r.height / 2) * dpr, (r.width / 2 + 8) * dpr, (r.height / 2 + 6) * dpr);
        }
        while (out.length < 16) out.push(0);
        return out;
    }

    function placeGrips() {
        for (const s of all) {
            const p = project(cam, W, H, s.x, s.y), w = s.w * p.k * .92, h = s.w * s.tex.h / s.tex.w * p.k * .92;
            const on = p.x > 0 && p.x < W && p.y > 0 && p.y < Math.min(H, innerHeight);
            if (on || document.activeElement !== s.grip) s.grip.hidden = !on;
            if (on) { s.grip.style.width = `${w}px`; s.grip.style.height = `${h}px`; s.grip.style.transform = `translate(${p.x - w / 2}px,${p.y - h / 2}px) rotate(${-s.rot - cam.roll}rad)`; }
        }
    }

    const wake = () => { if (!raf && alive) { last = 0; raf = requestAnimationFrame(frame); } };
    function frame(now: number) {
        raf = 0;
        const raw = last ? (now - last) / 1000 : .016, dt = Math.min(.05, raw); last = now;
        const k = 1 - Math.exp(-dt * 7), kp = 1 - Math.exp(-dt * 11), kf = 1 - Math.exp(-dt * 4);
        let live = false;
        if (Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) > .002) { mouse.x += (mouse.tx - mouse.x) * k; mouse.y += (mouse.ty - mouse.y) * k; live = true; }
        if (show) { play(now); live = true; }
        if (live || dirty) solve();
        if (show) { const e = 1 - Math.pow(1 - clamp(show.t / OPEN.end), 2.4); cam.d *= .76 + .24 * e; cam.tilt += (1 - e) * .1; }
        for (const s of all) {
            if (s.hide || s.vel) continue;
            if (s.fresh && s.tp !== s.rest) { const p = project(cam, W, H, s.x, s.y); if (p.y > 0 && p.y < H * .86 && p.x > -60 && p.x < W + 60) s.tp = s.rest; }
            if (Math.abs(s.tp - s.p) > .0008) { s.p += (s.tp - s.p) * (s.fresh ? kf : kp); live = true; } else if (s.fresh && s.tp === s.rest) s.fresh = false;
            if (Math.abs(s.tl - s.lift) > .0008) { s.lift += (s.tl - s.lift) * kp; live = true; }
            if (s.back) { s.x += (s.hx - s.x) * k; s.y += (s.hy - s.y) * k; live = true; if (Math.hypot(s.x - s.hx, s.y - s.hy) < .004) { s.x = s.hx; s.y = s.hy; s.back = s.moved = false; s.tl = 0; } }
            if (s.spin && playing && !document.hidden && visible(cam, W, H, s)) { s.spin[0] += dt * SPIN.rps * Math.PI * 2; live = true; }
        }
        if (live || dirty) {
            dirty = false;
            R.draw(cam, W, H, all, [-.42 + (mouse.x - .5) * .5, .55 - (mouse.y - .5) * .4], calm(), 60 * dpr);
            placeGrips();
            // drop resolution a notch if this machine can't keep up: a queue of late frames shows up as rare long ones, so average
            if (!show && raw < 1.5) { slow += raw; if (++frames === 45) { if (slow / frames > .021 && dpr > 1) { cap = Math.max(1, dpr - .3); layout(); } slow = frames = 0; } }
        }
        if (live && !raf) raf = requestAnimationFrame(frame);
    }

    // ---- the opening ----
    const land = (s: Sticker) => { s.hide = false; s.vel = undefined; s.x = s.hx; s.y = s.hy; s.rot = s.spec.rot; s.fresh = false; s.tp = s.rest; s.tl = 0; };
    /** Everything down, camera home. Runs at the end, or at once when the visitor does anything. */
    const finish = () => {
        if (!show) return;
        for (const f of show.flights) if (f.s.hide || f.s.vel) { land(f.s); f.s.p = f.s.rest; f.s.lift = 0; }
        show = null; dirty = true;
        for (const e of SKIP) removeEventListener(e, finish, true);
        wake();
    };
    const SKIP = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'scroll', 'resize'];
    function begin() {
        const ids = wide.matches ? LANDING.wide : LANDING.phone, n = ids.length - 1;
        show = { t0: 0, t: 0, flights: ids.map((id, i) => {
            // gaps shrink towards the end; each comes in over a different edge
            const s = all.find(a => a.spec.id === id)!, a = i * 2.4 + .7, reach = Math.max(W, H * .9) / (W / (wide.matches ? 16 : PHONE)) * .5;
            s.hide = true;
            return { s, at: OPEN.first + (OPEN.last - OPEN.first) * Math.pow(i / n, .72), dx: Math.cos(a) * reach, dy: Math.sin(a) * reach, turn: i % 2 ? .7 : -.6 };
        }) };
        for (const e of SKIP) addEventListener(e, finish, { capture: true, passive: true });
    }
    function play(now: number) {
        if (!show) return;
        show.t0 ||= now; const was = show.t; show.t = (now - show.t0) / 1000;
        for (const f of show.flights) {
            const { s } = f, u = 1 - (f.at - show.t) / OPEN.flight;
            if (u <= 0 || !s.hide && !s.vel) continue;
            if (u >= 1) { land(s); s.p = s.rest + .07; s.lift = .16; continue; }
            const way = (q: number) => 1 - Math.pow(clamp(q), 1.5), k = way(u), step = Math.max(.012, Math.min(.03, show.t - was)) / OPEN.flight;
            s.hide = false; s.x = s.hx + f.dx * k; s.y = s.hy + f.dy * k; s.rot = s.spec.rot + f.turn * k;
            s.lift = cam.d * .5 * (1 - u * u); s.p = .02;
            const v = (way(u - step) - k) * 1.1, c = Math.cos(s.rot), q = Math.sin(s.rot), vx = f.dx * v, vy = f.dy * v, cut = (x: number) => clamp(x, -.3, .3);
            s.vel = [cut((vx * c + vy * q) / s.w), cut((-vx * q + vy * c) / (s.w * s.tex.h / s.tex.w))];
        }
        if (show.t >= OPEN.end) finish();
    }

    // ---- moving stickers ----
    const raise = (s: Sticker) => { all.push(all.splice(all.indexOf(s), 1)[0]); all.forEach((a, i) => { a.z = i * .002; }); };
    const taken = (s: Sticker) => { s.moved = true; s.back = false; s.fresh = false; reset.hidden = false; };
    const back = (s: Sticker) => { if (s.moved) { s.back = true; s.tl = .3; wake(); } };
    const at = (x: number, y: number) => { const [lx, ly] = unproject(cam, W, H, x, y); return all.findLast(s => hits(s, lx, ly)); };
    const cursor = (c: string) => { document.documentElement.style.cursor = c; };
    let hover: Sticker | undefined, drag: { s: Sticker; ox: number; oy: number; x: number; y: number; on: boolean } | null = null, hold = 0;

    const setHover = (s?: Sticker) => {
        if (hover === s) return;
        if (hover) hover.tp = hover.rest;
        hover = s; if (s) { s.fresh = false; s.tp = s.rest * 2.1 + .02; }
        cursor(s ? 'grab' : ''); wake();
    };
    const lift = () => { if (!drag || drag.on) return; drag.on = true; const s = drag.s; taken(s); s.tl = .42; s.tp = s.rest * 1.7 + .02; raise(s); wake(); };
    const drop = (click: boolean) => {
        clearTimeout(hold); if (!drag) return;
        const { s, on } = drag; drag = null; s.tl = 0; s.tp = s.rest; hover = undefined; cursor(''); wake();
        if (click && !on && s.spec.goes) go(s.spec.goes);
    };
    const isUi = (t: EventTarget | null) => t instanceof Element && !!t.closest(UI);

    const events: [string, (e: never) => void, AddEventListenerOptions?][] = [
        ['scroll', () => { dirty = true; wake(); }, { passive: true }],
        ['resize', layout],
        ['pointermove', (e: PointerEvent) => {
            const touch = e.pointerType === 'touch';
            if (!touch && wide.matches) { mouse.tx = e.clientX / W; mouse.ty = e.clientY / H; wake(); }
            if (!drag) { if (!touch) setHover(isUi(e.target) ? undefined : at(e.clientX, e.clientY)); return; }
            const dx = Math.abs(e.clientX - drag.x), dy = Math.abs(e.clientY - drag.y);
            // a finger that moves before the hold is up is scrolling, unless it goes sideways
            if (!drag.on && dx + dy > 7) { if (!touch || dx > dy * 1.5) lift(); else { drop(false); return; } }
            if (drag.on) { const [x, y] = unproject(cam, W, H, clamp(e.clientX, 0, W), clamp(e.clientY, 0, H)); drag.s.x = x - drag.ox; drag.s.y = y - drag.oy; dirty = true; wake(); }
        }],
        ['pointerdown', (e: PointerEvent) => {
            if (e.button || drag || isUi(e.target)) return;
            const s = at(e.clientX, e.clientY); if (!s) return;
            const [x, y] = unproject(cam, W, H, e.clientX, e.clientY);
            s.back = false; drag = { s, ox: x - s.x, oy: y - s.y, x: e.clientX, y: e.clientY, on: false };
            if (e.pointerType === 'touch') hold = window.setTimeout(lift, 220);
            else { e.preventDefault(); cursor('grabbing'); }
        }],
        ['touchmove', (e: TouchEvent) => { if (drag?.on && e.cancelable) e.preventDefault(); }, { passive: false }],
        ['contextmenu', (e: Event) => { if (drag) e.preventDefault(); }],
        ['pointerup', () => drop(true)],
        ['pointercancel', () => drop(false)],
    ];
    for (const [type, fn, opts] of events) addEventListener(type, fn as EventListener, opts);

    for (const s of all) {
        const { goes } = s.spec;
        s.grip.addEventListener('focus', () => { s.fresh = false; s.tp = s.rest * 2.1 + .02; s.tl = .12; wake(); });
        s.grip.addEventListener('blur', () => { s.tp = s.rest; if (!s.back) s.tl = 0; dirty = true; wake(); });
        keys(s.grip, {
            move(dx, dy) {
                const p = project(cam, W, H, s.x, s.y), [x, y] = unproject(cam, W, H, clamp(p.x + dx, 30, W - 30), clamp(p.y + dy, 30, innerHeight - 30));
                if (!s.moved) raise(s);
                taken(s); s.x = x; s.y = y; dirty = true; wake();
            },
            back: () => back(s), open: goes ? () => go(goes) : undefined,
        });
    }
    reset.onclick = () => { all.forEach(back); reset.hidden = true; };

    // the page can change height under the lid: fonts, images, the music line
    let settle = 0;
    const sizes = new ResizeObserver(() => { clearTimeout(settle); settle = window.setTimeout(layout, 60); });
    sizes.observe(document.querySelector('main')!); sizes.observe(document.getElementById('music')!);

    const stop = () => {
        if (!alive) return;
        finish(); alive = false; cancelAnimationFrame(raf); clearTimeout(settle); sizes.disconnect(); drop(false);
        for (const [type, fn] of events) removeEventListener(type, fn as EventListener);
        all.forEach(s => s.grip.remove()); stops.forEach(s => s.text.forEach(t => { t.style.opacity = ''; }));
        reset.hidden = true; R.gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
    canvas.addEventListener('webglcontextlost', () => { if (alive) { stop(); onLost(); } });
    // one hidden frame of everything, so the first flight does not wait for the GPU
    layout(); solve();
    R.draw(cam, W, H, all.map(s => ({ ...s, x: cam.x, y: cam.y, vel: [.001, 0] as [number, number] })), [-.42, .55], calm(), 60 * dpr);
    R.draw(cam, W, H, all, [-.42, .55], calm(), 60 * dpr);
    await R.settled();
    // the first view looks the same with and without the opening: its stickers are already pressed down
    for (const s of all) if ((wide.matches ? LANDING.wide : LANDING.phone).includes(s.spec.id)) { s.p = s.tp = s.rest; s.fresh = false; }
    if (opening()) begin();
    dirty = true; wake();
    return { stop, play(p: boolean) { playing = p; dirty = true; wake(); } };
}
