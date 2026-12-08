# keystroke

Vanilla JS typing race client plus a small Node WebSocket server. The client has no dependencies, so it loads on console, TV and mobile browsers.

## Layout

index.html, favicon.svg, css/style.css, config.js and js/ make up the static client. js/app.js is the engine and solo modes, js/lobby.js is the room UI and socket client, js/anticheat.js and js/sound.js are standalone. server/server.js is the race backend.

## Live hosting

Never point the client at `http://localhost:3000` in production. Host the client on GitHub Pages (Settings, Pages, deploy from the repo root). Host the server on Render or Railway as a web service with start command `npm start`, then set the secure address in config.js:

window.KEYSTROKE_WS = "wss://your-service.onrender.com";

GitHub Pages cannot run WebSockets, so room buttons show a notice until that address is set. Share links look like `https://you.github.io/keystroke/?room=CODE`.

## Environment

PORT defaults to 8080. ALLOWED_ORIGINS is an optional comma separated list such as `https://you.github.io`.

## WebSocket events

Client to server: create {name, code, cap, bots, mods}, join {name, code}, ready, start, progress {pct, wpm, acc}, finish {wpm, acc, reason}, flag {reason}, daily {name, wpm}.
Server to client: room {code, host, you, cap, state, players}, start {text, mods}, log {msg}, error {msg}, daily {list}.

Rooms of 8 or 16 run as elimination brackets: after each round the slower half is out until two remain. Bots fill empty slots when enabled and are simulated by the server at pace targets between 40 and 110 WPM.

## Notes

Client anti-cheat is a deterrent. The server also checks monotonic progress and a 350 WPM ceiling. Ghosts, the solo daily board and the name are stored in localStorage. The global daily board lives in server memory and resets on restart.
