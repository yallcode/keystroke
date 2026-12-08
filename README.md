# keystroke

Vanilla JS typing race client plus a small Node WebSocket server. No client dependencies, so it loads on console, TV and mobile browsers.

## Layout

index.html, css/style.css, config.js and js/ are the static client. server/server.js is the race backend.

## Run

Client: serve the repo root with any static host. Server: `npm install && npm start`.

## Environment

PORT (default 8080). ALLOWED_ORIGINS, comma separated, optional. Set `window.KEYSTROKE_WS` in config.js to the live `wss://` URL.

## WebSocket events

Client to server: create {mods}, join {code}, start, progress {pct, wpm, acc}, finish {wpm, acc}, flag {reason}.
Server to client: room {code, host, you, players}, start {text, mods}, board {players}.

## Deploy

Push to GitHub and enable Pages on the root for the client. Create a Render or Railway web service with start command `npm start`, then put its `wss://` address in config.js. Client-side anti-cheat is a deterrent; the server also rejects non-monotonic progress and speeds above 350 WPM.
