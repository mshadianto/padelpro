# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

PadelPro is a single-file React app (`padel-coach.jsx`) — a padel coaching companion with drills, technique guides, match logging, gear recommendations, and warm-up routines. All UI text is in Indonesian (Bahasa Indonesia).

## Architecture

The entire app lives in `padel-coach.jsx` as a single React component tree:

- **Data constants** (top of file): `DRILLS`, `TECHNIQUES`, `GEAR_RECS`, `WARMUPS` — static content arrays with Indonesian text
- **Utility components**: `CourtSVG` (court diagram with highlight zones), `StarRating`, `ProgressRing`, `Badge`, `TabBar`
- **Main component**: `PadelCoach` (default export) — manages all state via `useState`/`useEffect` hooks, renders five tab sections: Drills, Teknik, Match, Gear, Warm Up
- **Styling**: All inline styles using a `COLORS` theme object (dark theme, accent green `#00e5a0`). Font: Manrope via Google Fonts CDN. Max-width 480px mobile-first layout.

## Key Details

- No build system, package manager, or config files — this is a standalone JSX component meant to be consumed by an external React setup.
- State is ephemeral (no persistence) — match logs reset on page reload.
- The component uses only `react` as a dependency (imports `useState`, `useEffect`, `useRef`).
- No tests or linting configured.
