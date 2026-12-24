# gopalkrishnajs

Personal portfolio: a royal blue A3 cutting mat covered in stickers, one per project, on a burgundy table. Scroll and the camera moves across the mat. The stickers peel, and you can drag them.

Live at [gopalkrishnajs.vercel.app](https://gopalkrishnajs.vercel.app).

## Stack

Vite and vanilla TypeScript, raw WebGL2 for the lid, no runtime dependencies. One Vercel function reads the last played track.

## Commands

```bash
npm install
npm run dev
npm run build      # type check, then build
npm run preview
npm run art        # redraw the sticker images, needs Chromium and a free port 5190
```

## Editing

- **Text and links**: `index.html`. Each project is one block, for example `id="toralizer"` or `id="crossbook"`.
- **Where stickers sit**: `src/lid/catalog.ts` for wide screens, `.stage` in `src/styles/main.css` for phones.
- **What stickers look like**: `art/stickers.ts`, then `npm run art`. It writes `src/img/` and `public/og.jpg`.
- **Résumé**: `public/resume/resume.pdf`.

## Structure

- `src/main.ts` - starts the lid, or the still page if it can't
- `src/lid/` - `scene.ts` runs the camera, the opening and dragging; `renderer.ts` and `shaders.ts` draw
- `src/still.ts` - draggable plain images, used without WebGL or with reduced motion
- `src/music.ts`, `api/now-playing.ts` - the music line
- `art/` - draws the stickers and the scratches ahead of time

## Music line

Three sources, first one that answers wins: Spotify directly, ListenBrainz (which can follow a Spotify or Last.fm account; both set up in the Vercel project settings, see `.env.example`), or the hand-picked songs in `src/on-repeat.ts`. With none of them the line stays hidden. `npm run dev` does not run the function; use `vercel dev` for that.

## Fallbacks

Without JavaScript, without WebGL or with `prefers-reduced-motion`, the page is complete and still. The opening plays once per session, and any scroll, key or click ends it.

## Fonts

Helvetica where installed, otherwise TeX Gyre Heros (`src/fonts/`, licence alongside).
