# CRISP 2.0

CRISP is a mobile-first React web app for daily thinking and communication coaching.

## Stack
- React + Vite
- Tailwind CSS
- Claude API (streaming)
- localStorage persistence

## Run
1. Install dependencies:
   - `npm install`
2. Start dev server:
   - `npm run dev`
3. Open the local URL in your browser.

## Build
- `npm run build`
- `npm run preview`

## Notes
- Enter your Claude API key in the app header (`sk-ant-...`).
- The key is stored locally in browser `localStorage` on that device only.
- Sessions, streak, and progress are persisted in `localStorage`.
