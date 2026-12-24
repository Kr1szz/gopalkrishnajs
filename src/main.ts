import { scene } from './lid/scene';
import { music } from './music';
import { still } from './still';

/* The opening plays once a session, on a plain visit to the top of the page. index.html decides
   before the first paint and sets .opening, which keeps the page dark until the lid fades up. */
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)');
let live: Awaited<ReturnType<typeof scene>> | null = null, playing = false;

function fallBack() {
    live?.stop(); live = null;
    if (root.classList.contains('still')) return;
    root.classList.remove('lid', 'gl', 'opening'); root.classList.add('still');
    still();
}

const undark = () => root.classList.remove('opening');
/** Anything the visitor does before the lid is ready, or a slow load, cancels the opening. */
const early = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
early.forEach(e => addEventListener(e, undark, { once: true, passive: true }));
const patience = setTimeout(undark, Math.max(0, 3000 - performance.now()));

async function start() {
    root.classList.add('movable');
    if (!root.classList.contains('lid')) return fallBack();
    try {
        const s = await scene(document.querySelector('canvas')!, fallBack, () => root.classList.contains('opening') && scrollY < 8 && !document.hidden);
        clearTimeout(patience); early.forEach(e => removeEventListener(e, undark));
        try { sessionStorage.setItem('opened', '1'); } catch { /* it will play again, no harm */ }
        if (calm.matches) { s.stop(); return fallBack(); }
        live = s; live.play(playing); root.classList.add('gl'); setTimeout(undark, 1000);
    } catch (e) {
        console.warn('The lid could not start, showing the still page.', e);
        fallBack();
    }
}
calm.addEventListener('change', () => { if (calm.matches && live) fallBack(); });

// the label tapes step out of the way while scrolling down, and come back on the way up
const tapes = document.querySelector('.tapes')!;
let before = scrollY;
addEventListener('scroll', () => {
    if (Math.abs(scrollY - before) < 6) return;
    tapes.classList.toggle('away', scrollY > before && scrollY > innerHeight * .3); before = scrollY;
}, { passive: true });

start();
const listen = () => music(p => { playing = p; live?.play(p); });
if (document.readyState === 'complete') listen(); else addEventListener('load', listen, { once: true });
