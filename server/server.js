const http = require("http");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 8080;
const ORIGINS = (process.env.ALLOWED_ORIGINS || "").split(",").filter(Boolean);
const WORDS = "the be to of and a in that have it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time".split(" ");
const MAX_WPM = 350;

const rooms = new Map();
let nextId = 1;

const server = http.createServer((req, res) => { res.writeHead(200); res.end("ok"); });
const wss = new WebSocketServer({
  server,
  verifyClient: info => !ORIGINS.length || ORIGINS.includes(info.origin)
});

function makeCode() {
  let code;
  do { code = Math.random().toString(36).slice(2, 6).toUpperCase(); } while (rooms.has(code));
  return code;
}
function makeText() {
  const out = [];
  for (let i = 0; i < 40; i++) out.push(WORDS[Math.floor(Math.random() * WORDS.length)]);
  return out.join(" ");
}
function broadcast(room, msg) {
  const raw = JSON.stringify(msg);
  room.players.forEach(p => p.ws.readyState === 1 && p.ws.send(raw));
}
function board(room) {
  broadcast(room, { t: "board", players: [...room.players.values()].map(p => ({ name: p.name, pct: p.pct, wpm: p.wpm, acc: p.acc, dq: p.dq })) });
}
function roomState(room, p) {
  return { t: "room", code: room.code, host: room.host, you: p.id, players: [...room.players.keys()] };
}
function join(room, ws) {
  const p = { id: nextId++, ws, name: "player" + nextId, pct: 0, wpm: 0, acc: 100, dq: false };
  p.room = room;
  room.players.set(p.id, p);
  ws.player = p;
  room.players.forEach(q => q.ws.send(JSON.stringify(roomState(room, q))));
}

wss.on("connection", ws => {
  ws.on("message", raw => {
    let m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    const p = ws.player;
    if (m.t === "create" && !p) {
      const room = { code: makeCode(), host: null, players: new Map(), mods: m.mods || {}, running: false };
      rooms.set(room.code, room);
      join(room, ws);
      room.host = ws.player.id;
      ws.send(JSON.stringify(roomState(room, ws.player)));
      return;
    }
    if (m.t === "join" && !p) {
      const room = rooms.get(m.code);
      if (room && !room.running) join(room, ws);
      return;
    }
    if (!p) return;
    const room = p.room;
    if (m.t === "start" && room.host === p.id && !room.running) {
      room.running = true;
      room.players.forEach(q => { q.pct = 0; q.wpm = 0; q.dq = false; });
      broadcast(room, { t: "start", text: makeText(), mods: room.mods });
    }
    if (m.t === "progress" && !p.dq) {
      const pct = Number(m.pct), wpm = Number(m.wpm);
      if (pct >= p.pct && pct <= 1 && wpm <= MAX_WPM) { p.pct = pct; p.wpm = wpm; p.acc = Number(m.acc) || 100; }
      else p.dq = true;
      board(room);
    }
    if (m.t === "flag") { p.dq = true; board(room); }
    if (m.t === "finish" && !p.dq) { p.pct = 1; p.wpm = Math.min(Number(m.wpm) || 0, MAX_WPM); board(room); }
  });
  ws.on("close", () => {
    const p = ws.player;
    if (!p) return;
    p.room.players.delete(p.id);
    if (!p.room.players.size) rooms.delete(p.room.code);
    else board(p.room);
  });
});

server.listen(PORT, () => console.log("keystroke server on " + PORT));
