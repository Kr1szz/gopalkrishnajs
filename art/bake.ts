/* Draws everything in src/img and the social image, then hands the files to bake.mjs. */
import { MARGIN, STICKERS } from '../src/lid/catalog';
import { extent, F0, Renderer, type Body, type Cam } from '../src/lid/renderer';
import { ART, buildSticker, SOURCE } from './stickers';
import { wear } from './wear';

const save = async (path: string, k: HTMLCanvasElement, q = .9, type = 'image/webp') => {
    const body = await new Promise<Blob | null>(r => k.toBlob(r, type, q));
    await fetch(`/__save?path=${encodeURIComponent(path)}`, { method: 'POST', body });
};
const canvas = (w: number, h: number) => { const k = document.createElement('canvas'); k.width = w; k.height = h; return k; };
const shrink = (src: HTMLCanvasElement, w: number) => { const k = canvas(w, Math.round(w * src.height / src.width)), c = k.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(src, 0, 0, k.width, k.height); return k; };
const NO_CALM = new Array(16).fill(0);
const LIGHT: [number, number] = [-.42, .55];
const TEX: Record<string, number> = { name: 2000, uring: 1360, yld: 1360 };
const STILL: Record<string, number> = { name: 1280, uring: 1000, yld: 1000, slots: 1000, space: 900, visit: 900, rise: 900 };

async function run() {
    if (Object.keys(ART).length !== STICKERS.length) throw new Error('art and catalog disagree');
    await Promise.all(['400 100px Shrikhand', '700 100px Heros'].map(f => document.fonts.load(f, 'Gopal61')));
    for (const k of ['sringeri-satellite', 'sringeri-monitor']) SOURCE[k] = await createImageBitmap(await (await fetch(`/art/sources/${k}.webp`)).blob());
    const W = wear(2048), W1 = wear(1024);
    for (const k of ['hair', 'scratch'] as const) { await save(`src/img/wear/${k}.webp`, W[k], .72); await save(`src/img/wear/${k}-s.webp`, W1[k], .72); }

    const glc = canvas(1600, 1600), R = new Renderer(glc, { antialias: true, alpha: true, keep: true });
    await R.load(await createImageBitmap(W.hair), await createImageBitmap(W.scratch));
    const bodies: Record<string, Body> = {};
    let i = 0;
    for (const s of STICKERS) {
        const full = buildSticker(s.id, 1).canvas, width = Math.min(full.width, TEX[s.id] ?? 960);
        await save(`src/img/tex/${s.id}.webp`, shrink(full, width)); await save(`src/img/tex/${s.id}-s.webp`, shrink(full, Math.round(width * .56)));
        const tex = R.sticker(await createImageBitmap(full, { imageOrientation: 'flipY', premultiplyAlpha: 'premultiply' }));
        const b: Body = { x: 0, y: 0, w: s.w, rot: 0, pd: s.peel[0] * Math.PI / 180, p: s.peel[1], lift: 0, seed: i * .173, z: i++ * .002, tex, ext: 0 };
        b.ext = extent(b); bodies[s.id] = b;

        // still image: same light, peel and shadow, on nothing
        const out = STILL[s.id] ?? 680, box = s.w * (1 + 2 * MARGIN);
        glc.width = out * 1.5; glc.height = Math.round(glc.width * (tex.h / tex.w + 2 * MARGIN) / (1 + 2 * MARGIN));
        const cam: Cam = { x: 0, y: 0, sx: 0, sy: 0, d: F0 * glc.height / 2 / (glc.width / box), tilt: 0, roll: 0 };
        R.draw(cam, glc.width, glc.height, [b], LIGHT, NO_CALM, 1, true);
        await save(`src/img/still/${s.id}.webp`, shrink(glc, out), .86);
    }
    const shot = async (path: string, w: number, h: number, cam: Omit<Cam, 'd'>, width: number, list: Body[], type: string, q: number) => {
        glc.width = w * 2; glc.height = h * 2;
        R.draw({ ...cam, d: F0 * h / 2 / (w / width) }, w, h, list, LIGHT, NO_CALM, 1);
        await save(path, shrink(glc, w), q, type);
    };
    // bare lid for the still page. Text can end up over any part of it, so its scratches are mostly faded out
    const lid = canvas(1600, 1200), lc = lid.getContext('2d')!; glc.width = 3200; glc.height = 2400;
    for (const [calm, alpha] of [[NO_CALM, 1], [[1600, 1200, 1600, 1200, ...NO_CALM.slice(4)], .72]] as const) {
        R.draw({ x: 0, y: -22, sx: 0, sy: 0, tilt: .2, roll: .05, d: F0 * 1200 / 2 / (1600 / 15) }, 1600, 1200, [], LIGHT, [...calm], 1);
        lc.globalAlpha = alpha; lc.drawImage(glc, 0, 0, 1600, 1200);
    }
    await save('src/img/lid.webp', lid, .8);
    // social card
    const at = (id: string, x: number, y: number, w: number, rot: number) => { const b = { ...bodies[id], x, y, w, rot }; b.ext = extent(b); return b; };
    await shot('public/og.jpg', 1200, 630, { x: 1.9, y: -.6, sx: 0, sy: 0, tilt: .22, roll: .03 }, 18.4, [
        at('book', 1.2, 4.6, 4.4, .06), at('sky', 7.5, 4.2, 3.6, -.06), at('onion', -6.4, 3.4, 3.2, -.12), at('roles', -3, -4.1, 5, .03),
        at('yld', 9.4, -3.4, 4.9, .1), at('uring', 4.3, -4.1, 4.9, -.07), at('name', -.4, .5, 10.6, 0),
    ], 'image/jpeg', .88);
}
run().then(() => fetch('/__done'), e => fetch(`/__done?error=${encodeURIComponent(e.stack || e)}`));
