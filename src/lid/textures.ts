const urls = import.meta.glob<string>('../img/tex/*.webp', { eager: true, query: '?url', import: 'default' });
const wearUrls = import.meta.glob<string>('../img/wear/*.webp', { eager: true, query: '?url', import: 'default' });

/** Decoded off the main thread, already flipped and premultiplied for WebGL. */
async function bitmap(url: string, flip: boolean) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    return createImageBitmap(await r.blob(), { imageOrientation: flip ? 'flipY' : 'from-image', premultiplyAlpha: flip ? 'premultiply' : 'none', colorSpaceConversion: 'none' });
}

export const stickerBitmap = (id: string, large: boolean) => bitmap(urls[`../img/tex/${id}${large ? '' : '-s'}.webp`], true);
export const wearBitmap = (id: 'hair' | 'scratch', large: boolean) => bitmap(wearUrls[`../img/wear/${id}${large ? '' : '-s'}.webp`], false);
