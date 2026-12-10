# keystroke

Vanilla JS typing client with a main menu, solo practice, Firebase accounts and a Node WebSocket server for rooms and brackets.

## Layout

index.html, favicon.svg, css/style.css, config.js and js/ are the static client. js/app.js is the typing engine and solo modes, js/nav.js the menu and views, js/auth.js Firebase accounts and stats, js/lobby.js the room client, js/anticheat.js and js/sound.js standalone. server/server.js is the race backend.

## Deploy the race server

On Render, create a Web Service from this repo with build command `npm install` and start command `npm start`. On Railway, deploy the repo and generate a public domain. Both give you an https address; the socket address is the same host with wss, for example `wss://keystroke.onrender.com`. Put that in config.js:

window.KEYSTROKE_WS = "wss://keystroke.onrender.com";

Until it is set, the multiplayer screen says the race server is not configured. GitHub Pages hosts the client only and cannot run the server.

## Firebase accounts

Create a Firebase project, enable Email/Password in Authentication, create a Firestore database, add a web app and paste its config into `window.FIREBASE_CONFIG` in config.js. Add your GitHub Pages domain under Authentication, Settings, Authorized domains. Firestore rules:

match /users/{uid} { allow read, write: if request.auth.uid == uid; }
match /competitive/{uid} { allow read: if request.auth != null; allow write: if request.auth.uid == uid; }

To make the server reject signed-out clients, set FIREBASE_API_KEY (the same web API key) in the server environment. Without it, the sign-in requirement is enforced in the client only.

## Environment

PORT is set by the host. ALLOWED_ORIGINS is an optional comma separated list such as `https://you.github.io`. FIREBASE_API_KEY is optional as above.

## WebSocket events

Client to server: create {token, name, elo, code, cap, bots, mods}, join {token, name, elo, code}, ready, start, progress {pct, wpm, acc}, finish {wpm, acc, reason}, flag {reason}, daily {name, wpm}.
Server to client: room, start {text, mods}, log {msg}, result {rank, delta, wpm, acc}, error {msg}, daily {list}.

Rooms of 8 or 16 are elimination brackets: the slower half drops each round. Bots fill empty slots when enabled. Client results update the signed-in profile and the competition leaderboard.

## config.js

Copy config.example.js to config.js and fill in KEYSTROKE_WS and FIREBASE_CONFIG. Updates never ship config.js, so your values stay put.

## Before you publish

Replace YOUR-DOMAIN in index.html (canonical, og:url, og:image, twitter:image), robots.txt and sitemap.xml with your real GitHub Pages address. Set KEYSTROKE_CONTACT in config.js (email, operator name and an optional form endpoint such as Formspree). Review the Privacy Policy and Terms views in index.html. No analytics or advertising cookies are used, so no cookie banner is included. If you add analytics later, add a consent bar first and update the policy. Icons are generated placeholders: replace favicon.svg, favicon.ico, apple-touch-icon.png, icon-192.png, icon-512.png and og-image.png with final artwork if you want. 404.html is served automatically by GitHub Pages.
