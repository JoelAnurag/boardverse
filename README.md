# BoardVerse

A zero-dependency, offline-capable collection of four classic tabletop board games built with HTML5, CSS3, and vanilla JavaScript — packaged as both an installable **Progressive Web App (PWA)** and a standalone **Windows Desktop App** launcher.

## Included Game Modes

- **Chess** — Custom SVG Staunton-style pieces, full rules (castling, en passant, pawn promotion dialog), checkmate/stalemate/draw detection (insufficient material, 50-move rule, threefold repetition), algebraic move log, captured material counter, board flip, Undo, Local 2P, and 3 AI levels (Easy / Medium / Hard alpha-beta minimax).
- **Checkers** — 8×8 English Draughts with forced captures, multi-jump chaining, crowned Kings, 40-move draw detection, Undo, move log, Local 2P, and 3 AI levels.
- **Ludo** — 15×15 classic board with 4 yards, 52-square track, safe star/start zones, home columns, 2–4 configurable player slots (Human / Bot AI / Off), animated dice (`Space` shortcut), bonus rolls on 6/capture/home, three-consecutive-6s forfeit rule, and exact finish roll.
- **Snakes & Ladders** — 10×10 serpentine board with dynamically aligned curved SVG snakes and wooden ladders, smooth hop/slide animations, **Classic** and **Turbo Twist** presets, 2–4 configurable player slots (Human / Bot AI / Off), bonus roll on 6, and exact roll to 100.

## Play & Install

- **Browser:** Open `index.html` directly (works over `file://` with no server needed).
- **Windows Desktop Window:** Double-click `BoardVerse-App.bat` to open in standalone Chrome/Edge app mode.
- **Offline Installable App (PWA):** Host via GitHub Pages (or any static host) and click **Install** in the top bar (or **Share → Add to Home Screen** on iOS Safari).

## Tech Stack

- Vanilla HTML5 / CSS3 / JavaScript (no build step, no external dependencies)
- Inline SVGs & synthesized Web Audio API sound effects
- Web App Manifest + Service Worker for offline caching
- Persistent play/win stats via `localStorage`
