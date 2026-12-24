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
    /** where the visitor left it last time, while it slides there */
    goal?: [number, number];
    /** not pressed down yet: settles the first time it is seen */
    fresh: boolean;
    slot: HTMLElement | null; grip: HTMLButtonElement;
}
interface Stop { el: HTMLElement; id: string; spot: HTMLElement; text: HTMLElement[] }

/** Lid point, lid units across the spot, and how the lid leans. "end" takes its point and size from the asset tag. */
const VIEW: Record<string, { c: [number, number]; w: number; tilt: number; roll: number }> = {
    name: { c: [0, 0], w: 9.7, tilt: .36, roll: .05 },
    uring: { c: [10.2, -6.1], w: 6.1, tilt: .2, roll: -.02 },
    'uring-out': { c: [2.3, -17], w: 16, tilt: .1, roll: -.012 },
    yld: { c: [3.8, -7.75], w: 6.2, tilt: .2, roll: .03 },
    'yld-out': { c: [2.3, -27], w: 16, tilt: .1, roll: .012 },
    rest: { c: [1.95, 1.75], w: 30, tilt: .1, roll: 0 },
    end: { c: [0, 0], w: 1, tilt: .24, roll: .02 },
};
/** The opening, in seconds: the bare mat on its table comes up out of the dark, stickers fly in from outside the picture,
    faster and faster, while the camera draws back; then it dives to the first view. */
const OPEN = { first: .9, last: 2.2, flight: .32, dive: 2.5, end: 3.6 };
/** Most pixels the canvas may have. Beyond this the eye gains little and integrated graphics choke. */
const PIXELS = 3.2e6;
/** Lid units across a phone screen */
const PHONE = 12.6;
const UI = 'a,button,.sheet,.say,figcaption,.off__text';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const curl = (s: Sticker, k: number) => s.rest * k + .02;
const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

interface Flight { s: Sticker; at: number; dx: number; dy: number; turn: number; w: number; ext: number; ox: number; oy: number }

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
        if (show) return;     // the opening ends with a layout of its own
        W = canvas.clientWidth; H = canvas.clientHeight; dpr = Math.min(devicePixelRatio || 1, cap, Math.max(1, Math.sqrt(PIXELS / (W * H))));
        const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
        const phone = !wide.matches;
        let ppu = W / PHONE, ox = W / 2, oy = 0, cx = 0, cy = 0;
        R.mat = phone ? [-PHONE / 2 + .25, -14 / ppu] : [-11.85, 8.6];
        if (!phone) { const r = rest.spot.getBoundingClientRect(); ppu = r.width / VIEW.rest.w; ox = r.left + r.width / 2; oy = r.top + scrollY + r.height / 2; [cx, cy] = VIEW.rest.c;
            // a tall window sees further up: the mat reaches higher, so that only a strip of table shows above it
            R.mat[1] = Math.max(R.mat[1], cy + (r.top - rest.el.getBoundingClientRect().top + r.height / 2) / ppu * 1.03 - 1.5); }
        // the mat ends beside the sheet of paper; what follows lies on the bare table
        const paper = document.querySelector('#rest .sheet')!.getBoundingClientRect(), foot = cy - (paper.bottom - Math.min(H * .3, paper.height * .3) + scrollY - oy) / ppu;
        R.size = [phone ? PHONE / 2 - .25 : 21, (R.mat[1] - foot) / 2];
        all.forEach((s, i) => {
            s.z = i * .002;
            let { x, y, w } = s.spec;
            s.hide = false;
            const home = !phone && s.spec.stop ? stops.find(q => q.id === s.spec.stop)! : null;
            if (home) {
                const r = home.spot.getBoundingClientRect(), v = VIEW[home.id], q = s.slot!.getBoundingClientRect(), u = r.width / v.w;
                w = s.slot!.offsetWidth / (1 + 2 * MARGIN) / u;
                x = v.c[0] + (q.left + q.width / 2 - r.left - r.width / 2) / u; y = v.c[1] - (q.top + q.height / 2 - r.top - r.height / 2) / u;
            } else if (phone || s.spec.anchored) {
                const r = s.slot?.getBoundingClientRect();
                if (r?.width) { w = s.slot!.offsetWidth / (1 + 2 * MARGIN) / ppu; x = cx + (r.left + r.width / 2 - ox) / ppu; y = cy - (r.top + scrollY + r.height / 2 - oy) / ppu; }
                else { x = 0; y = 1e5; }     // not part of this layout
            }
            const ox0 = s.hx, oy0 = s.hy, dx = s.moved ? s.x - s.hx : 0, dy = s.moved ? s.y - s.hy : 0;
            s.hx = x; s.hy = y; s.x = x + dx; s.y = y + dy; s.w = w; if (s.goal) s.goal = [s.goal[0] - ox0 + x, s.goal[1] - oy0 + y]; s.ext = extent(s);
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
        // a short last section never gets near the top of a tall window: it has arrived when the page ends
        const left = document.documentElement.scrollHeight - innerHeight - scrollY;
        for (let k = 1; k < stops.length; k++) { const top = stops[k].el.getBoundingClientRect().top, u = clamp(1 - (top - Math.max(.06 * H, k === stops.length - 1 ? top - left : 0)) / (.88 * H)); if (u > 0) { i = k - 1; t = u; } }
        for (const s of all) if (s.spec.stop) s.hide = s.spec.stop !== stops[i].id && !(t > 0 && s.spec.stop === stops[i + 1].id);
        const e = smooth(t), a = pose(stops[i]), b = t > 0 ? pose(stops[i + 1]) : a, m = (k: keyof typeof a) => a[k] + (b[k] - a[k]) * e;
        const hump = stops[i + 1]?.id === 'end' ? 0 : Math.sin(Math.PI * e);
        // on the way to a big project the camera first goes right up to its sticker, then backs off for the text
        const near = stops[i + 1]?.el.classList.contains('work'), push = near ? Math.sin(Math.PI * clamp((t - .42) / .5)) ** 2 : 0;
        cam = { x: m('x'), y: m('y'), sx: m('sx'), sy: m('sy'), tilt: m('tilt') + hump * .1 - (mouse.y - .5) * .03, roll: m('roll') + (mouse.x - .5) * .012, d: Math.exp(m('ld') + hump * .2 - push * .62) };
        stops.forEach((s, k) => {
            const o = k === i ? 1 - smooth(clamp(t * 2.6)) : k === i + 1 ? smooth(clamp((t - (near ? .8 : .62)) / (near ? .19 : .34))) : 0;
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
            const on = !s.hide && p.x > 0 && p.x < W && p.y > 0 && p.y < Math.min(H, innerHeight);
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
        if (show) stage(show.t);
        for (const s of all) {
            if (s.hide || s.vel) continue;
            if (s.fresh && s.tp !== s.rest) { const p = project(cam, W, H, s.x, s.y); if (p.y > 0 && p.y < H * .86 && p.x > -60 && p.x < W + 60) s.tp = s.rest; }
            if (Math.abs(s.tp - s.p) > .0008) { s.p += (s.tp - s.p) * (s.fresh ? kf : kp); live = true; } else if (s.fresh && s.tp === s.rest) s.fresh = false;
            if (Math.abs(s.tl - s.lift) > .0008) { s.lift += (s.tl - s.lift) * kp; live = true; }
            if (s.back) { s.x += (s.hx - s.x) * k; s.y += (s.hy - s.y) * k; live = true; if (Math.hypot(s.x - s.hx, s.y - s.hy) < .004) { s.x = s.hx; s.y = s.hy; s.back = s.moved = false; s.tl = 0; } }
            if (s.goal) { s.x += (s.goal[0] - s.x) * k; s.y += (s.goal[1] - s.y) * k; live = true; if (Math.hypot(s.x - s.goal[0], s.y - s.goal[1]) < .004) { [s.x, s.y] = s.goal; s.goal = undefined; } }
            if (s.spin && playing && !document.hidden && visible(cam, W, H, s)) { s.spin[0] += dt * SPIN.rps * Math.PI * 2; live = true; }
        }
        if (live || dirty) {
            dirty = false;
            R.draw(cam, W, H, all, [-.42 + (mouse.x - .5) * .5, .55 - (mouse.y - .5) * .4], show && show.t < OPEN.dive ? new Array(16).fill(0) : calm(), 60 * dpr);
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
        show = null; document.documentElement.classList.remove('landing', 'opening'); layout(); recall(true); dirty = true;
        for (const e of SKIP) removeEventListener(e, finish, true);
        wake();
    };
    const SKIP = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'scroll', 'resize'];
    /** The whole mat in the picture. Sizes in centimetres: on a phone it is as large as the first screen. */
    function whole() {
        if (wide.matches) return { left: -11.85, top: 8.6, hw: 21, hh: 14.85, ppu: Math.min(W / 49, H / 34.5) };
        const p = W / PHONE;
        return { left: -PHONE / 2 + .25, top: -14 / p, hw: PHONE / 2 - .25, hh: (H - 28) / p / 2, ppu: Math.min(W / 16.5, H / (H / p + 5)) };
    }
    /** Camera and mat at a moment of the opening; `cam` holds the first view when this is called. */
    function stage(t: number) {
        const o = whole(), k = smooth(clamp((t - OPEN.dive) / (OPEN.end - OPEN.dive))), e = 1 - Math.pow(1 - clamp(t / OPEN.dive), 2), mix = (a: number, b: number) => a + (b - a) * k;
        // while diving the far edge moves out of the picture, so that nothing jumps when the long mat takes over
        R.size = [o.hw, o.hh + k * 8]; R.mat = [o.left, o.top];
        // seen from this far the stickers are larger and further apart, to fill the mat; they shrink to their places in the dive
        const g = wide.matches ? mix(1.44, 1) : 1, ex = o.left + 1, ey = o.top - .9;
        for (const { s, w, ext, ox, oy } of show!.flights) { s.w = w * g; s.ext = ext * g; s.x = ex + (s.hx - ex) * g + ox; s.y = ey + (s.hy - ey) * g + oy; }
        const d = F0 * H / 2 / (o.ppu * (1.28 - .28 * e));
        cam = { x: mix(o.left + o.hw, cam.x), y: mix(o.top - o.hh, cam.y), sx: mix(0, cam.sx), sy: mix(0, cam.sy), d: Math.exp(mix(Math.log(d), Math.log(cam.d))), tilt: mix(.2 - .06 * e, cam.tilt), roll: mix(-.05 + .02 * e, cam.roll) };
    }
    function begin() {
        const o = whole(), first = wide.matches ? LANDING.wide : LANDING.phone, on = (s: Sticker) => !s.hide && !s.spec.stop && s.hy < o.top && s.hy > o.top - o.hh * 2;
        // the stickers of the first view, then the others on this part of the mat, and the name on top of it all
        const ids = [...first.filter(id => id !== 'name'), ...all.filter(s => on(s) && !first.includes(s.spec.id)).map(s => s.spec.id), 'name'], n = ids.length - 1;
        for (const s of all) if (!ids.includes(s.spec.id)) s.hide = true;       // further down the page, off this mat
        document.documentElement.classList.add('landing');
        show = { t0: 0, t: 0, flights: ids.map((id, i) => {
            // gaps shrink towards the end; each comes in over a different edge
            const s = all.find(a => a.spec.id === id)!, a = i * 2.4 + .7, reach = Math.hypot(W, H) / o.ppu * .5;
            s.hide = true;
            return { s, at: OPEN.first + (OPEN.last - OPEN.first) * Math.pow(i / n, .72), dx: Math.cos(a) * reach, dy: Math.sin(a) * reach, turn: i % 2 ? .7 : -.6, w: s.w, ext: s.ext, ox: 0, oy: 0 };
        }) };
        for (const e of SKIP) addEventListener(e, finish, { capture: true, passive: true });
    }
    function play(now: number) {
        if (!show) return;
        show.t0 ||= now; const was = show.t; show.t = (now - show.t0) / 1000;
        for (const f of show.flights) {
            const { s } = f, u = 1 - (f.at - show.t) / OPEN.flight;
            if (u <= 0 || !s.hide && !s.vel) continue;
            if (u >= 1) { land(s); f.ox = f.oy = 0; s.p = s.rest + .07; s.lift = .16; continue; }
            const way = (q: number) => 1 - Math.pow(clamp(q), 1.5), k = way(u), step = Math.max(.012, Math.min(.03, show.t - was)) / OPEN.flight;
            s.hide = false; f.ox = f.dx * k; f.oy = f.dy * k; s.rot = s.spec.rot + f.turn * k;
            s.lift = cam.d * .5 * (1 - u * u); s.p = .02;
            const v = (way(u - step) - k) * 1.1, c = Math.cos(s.rot), q = Math.sin(s.rot), vx = f.dx * v, vy = f.dy * v, cut = (x: number) => clamp(x, -.3, .3);
            s.vel = [cut((vx * c + vy * q) / s.w), cut((-vx * q + vy * c) / (s.w * s.tex.h / s.tex.w))];
        }
        if (show.t >= OPEN.end) finish();
    }

    // ---- the board stays the way a visitor left it: offsets from home, in this browser only ----
    const shelf = () => wide.matches ? 'board' : 'board-phone';
    const remember = () => {
        const left = all.filter(s => s.moved && !s.back).map(s => [s.spec.id, +(s.x - s.hx).toFixed(2), +(s.y - s.hy).toFixed(2)]);
        try { if (left.length) localStorage.setItem(shelf(), JSON.stringify(left)); else localStorage.removeItem(shelf()); } catch { /* private window: it just starts tidy next time */ }
    };
    const recall = (slide: boolean) => {
        let left: unknown; try { left = JSON.parse(localStorage.getItem(shelf()) || '[]'); } catch { return; }
        if (!Array.isArray(left)) return;
        for (const e of left) {
            const [id, dx, dy] = Array.isArray(e) ? e : [], s = all.find(a => a.spec.id === id);
            if (!s || !(Math.abs(dx) < 40 && Math.abs(dy) < 40)) continue;
            raise(s); taken(s);
            if (slide) s.goal = [s.hx + dx, s.hy + dy]; else { s.x = s.hx + dx; s.y = s.hy + dy; }
        }
    };

    // ---- moving stickers ----
    const raise = (s: Sticker) => { all.push(all.splice(all.indexOf(s), 1)[0]); all.forEach((a, i) => { a.z = i * .002; }); };
    const taken = (s: Sticker) => { s.moved = true; s.back = false; s.fresh = false; s.goal = undefined; reset.hidden = false; };
    const back = (s: Sticker) => { if (s.moved) { s.back = true; s.goal = undefined; s.tl = .3; wake(); } };
    const at = (x: number, y: number) => { const [lx, ly] = unproject(cam, W, H, x, y); return all.findLast(s => hits(s, lx, ly)); };
    const cursor = (c: string) => { document.documentElement.style.cursor = c; };
    let hover: Sticker | undefined, drag: { s: Sticker; ox: number; oy: number; x: number; y: number; on: boolean } | null = null, hold = 0;

    const setHover = (s?: Sticker) => {
        if (hover === s) return;
        if (hover) hover.tp = hover.rest;
        hover = s; if (s) { s.fresh = false; s.tp = curl(s, 2.1); }
        cursor(s ? 'grab' : ''); wake();
    };
    const lift = () => { if (!drag || drag.on) return; drag.on = true; const s = drag.s; taken(s); s.tl = .42; s.tp = curl(s, 1.7); raise(s); wake(); };
    const drop = (click: boolean) => {
        clearTimeout(hold); if (!drag) return;
        const { s, on } = drag; drag = null; s.tl = 0; s.tp = s.rest; if (on) remember(); hover = undefined; cursor(''); wake();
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
            s.back = false; s.goal = undefined; drag = { s, ox: x - s.x, oy: y - s.y, x: e.clientX, y: e.clientY, on: false };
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
        s.grip.addEventListener('focus', () => { s.fresh = false; s.tp = curl(s, 2.1); s.tl = .12; wake(); });
        s.grip.addEventListener('blur', () => { s.tp = s.rest; if (!s.back) s.tl = 0; dirty = true; wake(); });
        keys(s.grip, {
            move(dx, dy) {
                const p = project(cam, W, H, s.x, s.y), [x, y] = unproject(cam, W, H, clamp(p.x + dx, 30, W - 30), clamp(p.y + dy, 30, innerHeight - 30));
                if (!s.moved) raise(s);
                taken(s); s.x = x; s.y = y; remember(); dirty = true; wake();
            },
            back: () => { back(s); remember(); }, open: goes ? () => go(goes) : undefined,
        });
    }
    reset.onclick = () => { all.forEach(back); remember(); reset.hidden = true; };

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
    if (opening()) begin(); else recall(false);
    dirty = true; wake();
    return { stop, play(p: boolean) { playing = p; dirty = true; wake(); } };
}
