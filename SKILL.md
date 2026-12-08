# keystroke project rules

Architecture: static vanilla client (js/app.js engine, solo modes, ghost, daily; js/lobby.js room UI and socket; js/anticheat.js; js/sound.js; js/texts.js) and a ws server in server/server.js that owns text, bots, brackets, Elo and the daily board.

Timing: performance.now() on raw keydown and keyup. Mobile input arrives through the hidden #sink beforeinput handler. No client dependencies. Wrap localStorage in try/catch.

Anti-cheat: never flag fast human typing, rollover or quick taps. Keep isTrusted false, paste, drop and multi-character beforeinput jumps (outside IME composition) as instant flags. Timing flags need a 50-key window: more than 30 gaps under 1 ms, gap deviation under 0.8 ms, or hold deviation under 0.3 ms. DOM tamper detection discards our own renders with observer.takeRecords() inside guardedRender; do not reintroduce timers there. A flag locks input and shows the exact popup text with the Re-verify & Retry button.

UI: brand appears once in the header as an svg mark plus wordmark. Popups use the hidden attribute and stay hidden until opened or triggered. Room and header controls need row gaps. Room actions without a reachable wss:// server show a clear notice.

Style: background #121417, text #e2e8f0, accent #f59e0b, system monospace. No gradients, glow, glassmorphism, emoji or marketing copy. No inline code comments in any file.

Hosting: client on GitHub Pages, server on Render or Railway, wss:// address in config.js, never localhost:3000.

Rules: update this file whenever a persistent rule, preference or feature requirement is added. Not yet built: Elo-based matchmaking brackets, spectator telemetry beyond the roster.
