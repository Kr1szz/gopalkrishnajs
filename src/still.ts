/* The page without WebGL: the images themselves can be dragged and nudged. Nothing moves by itself. */
import { STICKERS } from './lid/catalog';
import { describe, go, keys } from './move';

export function still() {
    const reset = document.querySelector<HTMLButtonElement>('.reset')!, backs: (() => void)[] = [];
    let top = 1;
    for (const { id, label, goes } of STICKERS) {
        const el = document.querySelector<HTMLElement>(`.stk[data-id="${id}"]`);
        if (!el) continue;
        let x = 0, y = 0;
        const put = (nx: number, ny: number) => { x = nx; y = ny; el.style.translate = `${x}px ${y}px`; if (x || y) reset.hidden = false; };
        const back = () => put(0, 0), raise = () => { el.style.zIndex = `${++top}`; };
        backs.push(back);
        el.classList.add('loose'); el.tabIndex = 0;
        el.setAttribute('role', 'button'); el.setAttribute('aria-label', describe(label, goes));
        keys(el, { move: (dx, dy) => { put(x + dx, y + dy); raise(); }, back, open: goes ? () => go(goes) : undefined });
        el.addEventListener('dragstart', e => e.preventDefault());
        el.addEventListener('pointerdown', e => {
            if (e.button) return;
            const sx = e.clientX - x, sy = e.clientY - y, x0 = e.clientX, y0 = e.clientY; let moved = false;
            el.setPointerCapture(e.pointerId);
            const move = (m: PointerEvent) => {
                if (!moved && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
                if (!moved) { moved = true; raise(); }
                put(m.clientX - sx, m.clientY - sy);
            };
            const end = (u: PointerEvent) => {
                el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end);
                if (!moved && u.type === 'pointerup' && goes) go(goes);
            };
            el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
        });
    }
    reset.onclick = () => { backs.forEach(b => b()); reset.hidden = true; };
}
