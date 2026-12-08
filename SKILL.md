# keystroke project rules

Architecture: static vanilla client (js/app.js engine and UI, js/anticheat.js, js/sound.js, js/texts.js) and a ws server in server/server.js that owns text selection and relays progress.

Timing: use performance.now() on raw keydown and keyup. Mobile input arrives through the hidden #sink beforeinput handler. Never use external dependencies on the client.

Anti-cheat: flag isTrusted false, key gaps under 3 ms, near-zero gap or hold variance, zero hold, paste, multi-character input jumps, prompt DOM mutation outside guardedRender, focus loss, tab switch, F12 and Ctrl+Shift+I/J/C. A flag locks input and shows the exact popup text with the Re-verify button.

Style: background #121417, text #e2e8f0, accent #f59e0b, system monospace. No gradients, glow, glassmorphism, emoji or marketing copy.

Rules: update this file whenever a persistent rule, preference or feature requirement is added. Not yet built: Elo matchmaking, spectator, tournament brackets, ghost mode, daily leaderboard.
