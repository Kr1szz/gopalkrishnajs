/* Scratch maps for the lid, tileable, white on black. */
const TAU = Math.PI * 2;
function rng(s: number) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function wear(n: number) {
    const R = rng(77), z = n / 2048;
    const layer = () => { const k = document.createElement('canvas'); k.width = k.height = n; const c = k.getContext('2d')!; c.fillStyle = '#000'; c.fillRect(0, 0, n, n); return { k, c }; };
    const stroke = (c: CanvasRenderingContext2D, x: number, y: number, a: number, l: number, bend: number, w: number, al: number) => {
        c.strokeStyle = `rgba(255,255,255,${al})`; c.lineWidth = w;
        for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
            c.beginPath(); c.moveTo(x + ox, y + oy);
            c.quadraticCurveTo(x + ox + Math.cos(a) * l / 2 - Math.sin(a) * bend, y + oy + Math.sin(a) * l / 2 + Math.cos(a) * bend, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l);
            c.stroke();
        }
    };
    const hair = layer(), scr = layer();
    for (let i = 0; i < 170; i++) {
        const fam = R() < .6 ? -.5 + R() * .5 : R() * TAU;
        stroke(hair.c, R() * n, R() * n, fam, (40 + R() ** 3 * 900) * z, (R() - .5) * 90 * z, (.7 + R() * .8) * Math.max(z, .6), .12 + R() * .5);
    }
    // scuffs: patches of near-parallel hairlines, the way a zip or a table edge marks metal
    for (let p = 0; p < 9; p++) {
        const X = R() * n, Y = R() * n, A = R() * TAU, sp = (60 + R() * 120) * z;
        for (let i = 0; i < 46; i++) {
            const u = (R() + R() - 1) * sp, v = (R() + R() - 1) * sp * 1.6;
            stroke(hair.c, X - Math.sin(A) * u + Math.cos(A) * v, Y + Math.cos(A) * u + Math.sin(A) * v, A + (R() - .5) * .12, (30 + R() * 150) * z, (R() - .5) * 8 * z, .8 * Math.max(z, .6), .12 + R() * .4);
        }
    }
    scr.c.lineCap = 'round';
    for (let i = 0; i < 15; i++) stroke(scr.c, R() * n, R() * n, -.6 + R() * .9, (50 + R() ** 2 * 420) * z, (R() - .5) * 50 * z, (1.4 + R() * 2) * z, .45 + R() * .5);
    for (let i = 0; i < 18; i++) { const x = R() * n, y = R() * n; stroke(scr.c, x, y, R() * TAU, (2 + R() * 8) * z, 0, (2 + R() * 4) * z, .5 + R() * .5); }
    return { hair: hair.k, scratch: scr.k };
}
