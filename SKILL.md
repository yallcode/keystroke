# keystroke project rules

Architecture: static vanilla client (js/app.js engine and solo modes, js/nav.js views, js/auth.js Firebase Auth and Firestore, js/lobby.js room client, js/anticheat.js, js/sound.js, js/texts.js) and a ws server in server/server.js that owns text, bots, brackets and results.

Navigation: the page opens on the main menu only. Views are Play, Multiplayer, Leaderboards, Account and Settings; every view has a main menu button in the header. Panels and modals use the hidden attribute and stay hidden until opened or triggered. Never dump all modes and panels on one screen.

Accounts: solo practice never needs sign-in. Creating or joining rooms and viewing or posting to the competition leaderboard require a Firebase account, and signed-out users see a sign-in prompt. Profile stats (best wpm, accuracy, Elo, wins, matches) live in Firestore users/{uid}; competition scores in competitive/{uid}.

Hosting: client on GitHub Pages, server on Render or Railway. The socket address is set only in config.js as window.KEYSTROKE_WS = "wss://host". When it is empty the multiplayer screen shows a clear not-configured status. Never default to a local address in configs or docs. Firebase web config also lives in config.js.

Anti-cheat: never flag fast typing, rollover or key mashing. Instant flags are isTrusted false, paste, drop and multi-character beforeinput jumps outside IME. Timing flags need a 50-key window with near-zero variance and a human-range mean gap or hold, and are skipped while more than four keys are held. A flag locks input and shows the exact popup text with the Re-verify & Retry button. guardedRender uses observer.takeRecords(), not timers.

Style: background #121417, text #e2e8f0, accent #f59e0b, system monospace. Every control sits in a flex row or column with a gap and a concise label. No gradients, glow, glassmorphism, emoji or marketing copy. No inline code comments in any file.

Rules: update this file whenever a persistent rule, preference or feature requirement is added. Not yet built: Elo-based matchmaking, spectator telemetry beyond the roster.
