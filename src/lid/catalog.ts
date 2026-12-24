/* Every sticker on the lid. Positions are in lid units with the name sticker at 0,0 and y up.
   They are only used on wide screens: on phones a sticker sits wherever its <img> sits in the
   page, so the phone layout is plain CSS (see .stage in main.css). */
export interface Spec {
    id: string;
    /** spoken name for keyboard and screen reader users */
    label: string;
    x: number; y: number; w: number;
    /** rotation in radians */
    rot: number;
    /** direction of the peeling corner in degrees, and how far it has come up */
    peel: [number, number];
    /** on wide screens too, sit where the page puts it instead of at x, y */
    anchored?: true;
    /** on wide screens, sits in the spot of this stop, where the page puts it, and is only there around that stop */
    stop?: string;
    /** section a click opens */
    goes?: string;
}

export const STICKERS: Spec[] = [
    { id: 'tag', label: 'Asset tag', x: 0, y: -60, w: 6.2, rot: .05, peel: [200, .04], anchored: true },
    { id: 'record', label: 'Record', x: 0, y: -40, w: 6, rot: 0, peel: [-125, .05], anchored: true },
    { id: 'nerd', label: 'Easily nerd-sniped', x: 0, y: -40, w: 3, rot: -.08, peel: [-35, .08], anchored: true },
    { id: 'book', label: 'Crossbook', x: .9, y: 4.75, w: 4.9, rot: .05, peel: [22, .075], goes: 'crossbook' },
    { id: 'onion', label: 'Toralizer', x: -7.95, y: 3, w: 4, rot: -.1, peel: [118, .06], goes: 'toralizer' },
    { id: 'car', label: 'Racing car, box box', x: 6, y: 5.3, w: 3.5, rot: .5, peel: [30, .06] },
    { id: 'can', label: 'Dented drink can', x: -4.2, y: 5.2, w: 1.7, rot: -1.75, peel: [80, .06] },
    { id: 'scarf', label: 'Red and white matchday scarf', x: 12.3, y: 5.1, w: 3.8, rot: -.08, peel: [-20, .05] },
    { id: 'cmd', label: 'Avengers Command', x: 12.5, y: 1.2, w: 3.9, rot: -.12, peel: [60, .07], goes: 'avengers-command' },
    { id: 'sky', label: 'SkyPulse', x: 7.7, y: .1, w: 4.5, rot: .1, peel: [150, .08], goes: 'skypulse' },
    { id: 'roles', label: 'Open to new roles', x: 3.45, y: -3.6, w: 4.2, rot: .045, peel: [20, .07], goes: 'contact' },
    { id: 'uring', label: 'uring-policy', x: 10.2, y: -6.1, w: 6.6, rot: -.07, peel: [50, .098], goes: 'uring' },
    { id: 'yld', label: 'yld-analysis', x: 3.8, y: -7.75, w: 6.6, rot: .06, peel: [52, .1], goes: 'yld' },
    { id: 'drift', label: 'DriftSafe', x: -7.6, y: -1.45, w: 3.4, rot: .1, peel: [40, .06], goes: 'driftsafe' },
    { id: 'slots', label: '65 ways in, refused', x: 0, y: -80, w: 6, rot: .02, peel: [35, .06], stop: 'uring-out' },
    { id: 'ops', label: 'Needs only four', x: 0, y: -80, w: 4, rot: -.04, peel: [150, .07], stop: 'uring-out' },
    { id: 'denied', label: 'Denied', x: 0, y: -80, w: 4, rot: .05, peel: [30, .08], stop: 'uring-out' },
    { id: 'space', label: 'Sringeri from orbit', x: 0, y: -80, w: 4, rot: .04, peel: [215, .05], stop: 'yld-out' },
    { id: 'visit', label: 'Visit these 20 first', x: 0, y: -80, w: 4, rot: -.04, peel: [215, .05], stop: 'yld-out' },
    { id: 'rise', label: 'Lasting decline, by taluk', x: 0, y: -80, w: 5, rot: .025, peel: [40, .06], stop: 'yld-out' },
    { id: 'name', label: 'Gopalkrishna JS', x: 0, y: 0, w: 10.8, rot: 0, peel: [196, .028] },
];

/** The record's label: radius as a share of the sticker's width, and turns per second. */
export const SPIN = { id: 'record', radius: 150 / 1140, rps: 33.3 / 60 };

/** Blank border around the sticker in the still images, as a share of its width on each side. */
export const MARGIN = .06;

/** The opening: the order stickers land in, wide screens and phones. Ones out of view are left out
    and simply lie there already. The last one is the way to get in touch. */
export const LANDING = {
    wide: ['uring', 'yld', 'name', 'sky', 'book', 'can', 'roles'],
    phone: ['name', 'sky', 'cmd', 'onion', 'book', 'drift', 'can', 'scarf', 'roles'],
};
