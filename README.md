# GTA 6 — Cloud Gaming (Prank)

A mobile-first, fan-made prank web app. It simulates a cloud-gaming launcher and queue for GTA VI, then Rickrolls the viewer and links to Instagram.

**Unofficial fan project. Not affiliated with Rockstar Games.**

## Flow

1. Simulated security notice (CANCEL / CONTINUE)
2. Cloud gaming library with a single GTA VI card
3. 25-second simulated connection and queue sequence
4. Official Rick Astley video playback (unmuted when the browser allows it, with a tap-to-start fallback)
5. Final screen with Replay, Home and an Instagram follow link

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173
```

## Build

```bash
npm run build    # static output in dist/
npm run preview  # preview the production build
```

Deploy the `dist/` folder to any static host (Netlify, Vercel, GitHub Pages, Cloudflare Pages).

## Notes

- YouTube may block unmuted autoplay; the app then shows a TAP TO START overlay and enables audio on tap.
- The cloud connection, servers and queue are simulated. No game files, accounts, payments or device permissions are used.
- Dev-only URL shortcuts: `?screen=launcher`, `?screen=connecting`, `?screen=video`, `?screen=final` (stripped from production builds).
