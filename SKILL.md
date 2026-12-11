# keystroke project rules

Architecture: static vanilla client (js/app.js engine and solo modes, js/nav.js views, js/auth.js Firebase Auth and Firestore, js/lobby.js room client, js/anticheat.js, js/sound.js, js/texts.js) and a ws server in server/server.js that owns text, bots, brackets and results.

Navigation: the page opens on the main menu only. Views are Play, Multiplayer, Leaderboards, Account and Settings; every view has a main menu button in the header. Panels and modals use the hidden attribute and stay hidden until opened or triggered. Never dump all modes and panels on one screen.

Accounts: solo practice never needs sign-in. Creating or joining rooms and viewing or posting to the competition leaderboard require a Firebase account, and signed-out users see a sign-in prompt. Profile stats (best wpm, accuracy, Elo, wins, matches) live in Firestore users/{uid}; competition scores in leaderboard/{uid}.

Hosting: client on GitHub Pages at https://yallcode.github.io/keystroke/. Live rooms need a wss:// WebSocket server; never name a specific host in the UI or docs. The socket address is set only in config.js as window.KEYSTROKE_WS = "wss://host". When it is empty the multiplayer screen shows a clear not-configured status. Never default to a local address in configs or docs. Firebase web config also lives in config.js.

Anti-cheat: never flag fast typing, rollover or key mashing. Instant flags are isTrusted false, paste, drop and multi-character beforeinput jumps outside IME. Timing flags need a 50-key window with near-zero variance and a human-range mean gap or hold, and are skipped while more than four keys are held. A flag locks input and shows the exact popup text with the Re-verify & Retry button. guardedRender uses observer.takeRecords(), not timers.

Style: background #121417, text #e2e8f0, accent #f59e0b, system monospace. Every control sits in a flex row or column with a gap and a concise label. No gradients, glow, glassmorphism, emoji or marketing copy. No inline code comments in any file.

Rules: update this file whenever a persistent rule, preference or feature requirement is added. Not yet built: Elo-based matchmaking, spectator telemetry beyond the roster.

Play-only input: typing, switch sounds, Tab restart and drill run only while Nav.active() is solo or multi and the game body is visible, never on the menu, settings, leaderboards or account, and never inside an input, textarea, select or contenteditable. Tab restart is solo only.

Views: exactly one view is visible at a time. Nav.show sets hidden and display none on every inactive view and closes the calibration modal.

Cached state: Auth restores the cached user and profile from localStorage immediately, then syncs Firebase Auth and Firestore in the background with timeouts. Signed-out UI appears only after Firebase confirms there is no session. Firestore failures and a missing wss:// address show plain status lines on the menu, the account view and the room panel.

config.js belongs to the site owner. Never overwrite it in updates; ship config.example.js instead.

Anti-cheat: timing flags also need ten consecutive suspicious keystrokes, so brief mashing or bursts never trigger a popup.

Production essentials: the footer links to the Privacy, Terms and Contact views, which live in index.html and are routed by Nav. No cookie banner exists because only strictly necessary storage is used; add a consent bar and update the privacy view before adding any analytics or ad scripts. Operator and contact are written directly in index.html and default in js/contact.js; window.KEYSTROKE_CONTACT can override them. Operator is YallCode, contact is yallcc.info@gmail.com, and the site URL is https://yallcode.github.io/keystroke/ in the SEO tags, robots.txt, sitemap.xml and 404.html.

Run integrity: once a test ends, typing, sounds, graph points and stats are ignored until restart (Tab in solo or the Restart button). event.repeat is ignored for character keys. Speeds above 260 WPM or twelve consecutive characters under 25 ms apart reset the run to 0 with a note and a cleared graph, and flag the player in a room. Weak-key lists drop undefined, null and blank keys. The footer and README state that the site was built with AI assistance. The main menu shows a one-line status strip with sign-in, Elo and race server readiness.
