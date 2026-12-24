/* Keyboard handling shared by the drawn lid and the still page. */
export function keys(el: HTMLElement, act: { move(dx: number, dy: number): void; back(): void; open?(): void }) {
    el.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const n = e.shiftKey ? 80 : 20, d = ({ ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] } as Record<string, [number, number]>)[e.key];
        if (d) act.move(...d);
        else if (e.key === 'Escape') act.back();
        else if ((e.key === 'Enter' || e.key === ' ') && act.open) act.open();
        else return;
        e.preventDefault();
    });
}

export function go(id: string) {
    if (location.hash === `#${id}`) document.getElementById(id)?.scrollIntoView();
    else location.hash = id;
}

export const describe = (label: string, goes?: string) => `${label} sticker. Arrow keys move it, Shift for bigger steps, Escape puts it back.${goes ? ' Enter jumps to it on the page.' : ''}`;
