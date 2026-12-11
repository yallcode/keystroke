# keystroke

Vanilla JS typing client with a main menu, solo practice, Firebase accounts and a Node WebSocket server for rooms and brackets.

## Layout

index.html, favicon.svg, css/style.css, config.js and js/ are the static client. js/app.js is the typing engine and solo modes, js/nav.js the menu and views, js/auth.js Firebase accounts and stats, js/lobby.js the room client, js/anticheat.js and js/sound.js standalone. server/server.js is the race backend.

## Live rooms

Live rooms need a WebSocket server running `server/server.js` behind a secure `wss://` address. Run it with `npm install && npm start` on any host that supports Node and secure WebSockets, then set the address in config.js:

window.KEYSTROKE_WS = "wss://your-server-host";

Until it is set, the multiplayer screen says live rooms are not configured. GitHub Pages hosts the client only and cannot run the server.

## Firebase accounts

Create a Firebase project, enable Email/Password in Authentication, create a Firestore database, add a web app and paste its config into `window.FIREBASE_CONFIG` in config.js. Add your GitHub Pages domain under Authentication, Settings, Authorized domains. Paste firestore.rules into Firebase, Firestore Database, Rules, and publish. Profiles live in users/{uid} and competition scores in leaderboard/{uid}. Each player can only write their own documents, and nobody can delete.

To make the server reject signed-out clients, set FIREBASE_API_KEY (the same web API key) in the server environment. Without it, the sign-in requirement is enforced in the client only.

## Environment

PORT is set by the host. ALLOWED_ORIGINS is an optional comma separated list such as `https://you.github.io`. FIREBASE_API_KEY is optional as above.

## WebSocket events

Client to server: create {token, name, elo, code, cap, bots, mods}, join {token, name, elo, code}, ready, start, progress {pct, wpm, acc}, finish {wpm, acc, reason}, flag {reason}, daily {name, wpm}.
Server to client: room, start {text, mods}, log {msg}, result {rank, delta, wpm, acc}, error {msg}, daily {list}.

Rooms of 8 or 16 are elimination brackets: the slower half drops each round. Bots fill empty slots when enabled. Client results update the signed-in profile and the competition leaderboard.

## config.js

Copy config.example.js to config.js and fill in KEYSTROKE_WS and FIREBASE_CONFIG. Updates never ship config.js, so your values stay put.

## Site details

Site URL: https://yallcode.github.io/keystroke/. Operator YallCode, contact yallcc.info@gmail.com. These appear in index.html, js/contact.js, robots.txt, sitemap.xml and 404.html. No analytics or advertising cookies are used, so no cookie banner is included. If you add analytics later, add a consent bar first and update the privacy view.

## About

keystroke was built by YallCode!
