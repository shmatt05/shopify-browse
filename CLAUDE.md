# 260 Browser - Development Guide

## Commands
- **Dev server**: `npm run dev`
- **Tests**: `npm test`
- **Type check and build**: `npm run build` (outputs `dist/`)
- **Events job**: `npm run events -- events.json`
- **Deploy**: `firebase hosting:channel:deploy preview`, check it, then `firebase deploy --only hosting`

## Architecture
- Static Vite + React + TypeScript app on Firebase Hosting (free plan, no functions).
- `src/lib`: pure logic with tests. Put new rules here, not in components.
- `src/app`: catalog loading, schedule, and everything kept on the device.
- `scripts/events`: hourly GitHub Action that publishes `events.json` to the `data` branch.

## Rules
- Be gentle with stores: 3 pages at once, stop on refusal, never work around a bot check. Develop against saved data.
- The 260 catalog changes constantly. Never hardcode brands, types, colors or sizes.
- Store text is untrusted. Render it as text, never as HTML.
- Incomplete or old data must say so on screen.
- `analysis/` holds third-party keys. Never commit it; this repo is public.

## Code Style
- 2-space indentation, semicolons, camelCase; PascalCase for components and classes
- `async/await` over promise chains; log with a `[prefix]`
- JSDoc on exported functions
- ARIA labels, keyboard support and visible focus on every control
