const http = require("http");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 8080;
const ORIGINS = (process.env.ALLOWED_ORIGINS || "").split(",").filter(Boolean);
const MAX_WPM = 350;
const WORDS = "the be to of and a in that have it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time".split(" ");

const rooms = new Map();
let dailyDay = "";
let dailyBoard = new Map();
let nextId = 1;

const dayKey = () => new Date().toISOString().slice(0, 10);
const clampElo = e => (Number(e) >= 0 && Number(e) <= 4000 ? Math.round(Number(e)) : 1000);
const clean = (s, n) => String(s || "").replace(/[^\w\- ]/g, "").slice(0, n);
const makeText = () => Array.from({ length: 40 }, () => WORDS[Math.floor(Math.random() * WORDS.length)]).join(" ");
async function verify(token) {
  const key = process.env.FIREBASE_API_KEY;
  if (!key) return { ok: true };
  if (!token) return { ok: false };
  try {
    const res = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + key, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: token }) });
    const data = await res.json();
    return data.users && data.users[0] ? { ok: true } : { ok: false };
  } catch (e) { return { ok: false }; }
}
const humans = room => [...room.players.values()].filter(p => !p.bot);
const active = room => [...room.players.values()].filter(p => !p.out);
const reply = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
const broadcast = (room, msg) => humans(room).forEach(p => reply(p.ws, msg));
const log = (room, msg) => broadcast(room, { t: "log", msg });

const server = http.createServer((req, res) => { res.writeHead(200); res.end("ok"); });
const wss = new WebSocketServer({ server, verifyClient: info => !ORIGINS.length || ORIGINS.includes(info.origin) });

function sync(room) {
  const players = [...room.players.values()].map(p => ({ id: p.id, name: p.name, elo: p.elo, status: p.out ? "out" : p.status, wpm: p.wpm, pct: p.pct, acc: p.acc }));
  humans(room).forEach(p => reply(p.ws, { t: "room", code: room.code, host: room.host, you: p.id, cap: room.cap, state: room.state, players }));
}

function addPlayer(room, ws, name, bot) {
  const p = { id: nextId++, ws, name, bot: !!bot, status: "connected", elo: 1000, pct: 0, wpm: 0, acc: 100, out: false, done: false, dq: false, room, target: 40 + Math.random() * 70 };
  room.players.set(p.id, p);
  if (ws) ws.player = p;
  return p;
}

function startRound(room) {
  while (room.bots && room.players.size < room.cap) addPlayer(room, null, "bot" + Math.floor(Math.random() * 900 + 100), true);
  room.state = "racing";
  room.round++;
  room.text = makeText();
  active(room).forEach(p => Object.assign(p, { status: "racing", pct: 0, wpm: 0, acc: 100, done: false, dq: false }));
  broadcast(room, { t: "start", text: room.text, mods: room.mods });
  log(room, "round " + room.round + " with " + active(room).length + " players");
  room.deadline = Date.now() + 150000;
  clearInterval(room.timer);
  room.timer = setInterval(() => tick(room), 500);
  sync(room);
}

function tick(room) {
  active(room).filter(p => p.bot && !p.done).forEach(p => {
    p.pct = Math.min(1, p.pct + (p.target * 5 / 120 + Math.random() * 2) / room.text.length);
    p.wpm = Math.round(p.target + Math.random() * 6 - 3);
    if (p.pct >= 1) { p.done = true; p.status = "finished"; }
  });
  sync(room);
  if (active(room).every(p => p.done || p.dq) || Date.now() > room.deadline) endRound(room);
}

function endRound(room) {
  clearInterval(room.timer);
  const score = p => (p.dq ? -1 : p.done ? 1000 + p.wpm : p.pct * 100);
  const ranked = active(room).sort((a, b) => score(b) - score(a));
  const settle = (list, offset) => list.forEach((p, i) => {
    const d = i + offset < ranked.length / 2 ? 12 : -12;
    p.elo += d;
    if (!p.bot) reply(p.ws, { t: "result", rank: i + offset, delta: d, wpm: p.wpm, acc: p.acc });
  });
  log(room, "winner: " + ranked[0].name);
  if (room.cap > 2 && ranked.length > 2) {
    const dropped = ranked.slice(Math.ceil(ranked.length / 2));
    dropped.forEach(p => { p.out = true; });
    settle(dropped, Math.ceil(ranked.length / 2));
    log(room, "eliminated: " + dropped.map(p => p.name).join(", "));
    room.state = "between";
    sync(room);
    setTimeout(() => { if (rooms.has(room.code)) startRound(room); }, 5000);
    return;
  }
  settle(ranked, 0);
  room.state = "lobby";
  room.round = 0;
  [...room.players.values()].filter(p => p.bot).forEach(p => room.players.delete(p.id));
  room.players.forEach(p => { p.out = false; p.status = "connected"; });
  sync(room);
}

function dailyList() {
  if (dailyDay !== dayKey()) { dailyDay = dayKey(); dailyBoard = new Map(); }
  return [...dailyBoard.entries()].map(([name, wpm]) => ({ name, wpm })).sort((a, b) => b.wpm - a.wpm).slice(0, 10);
}

wss.on("connection", ws => {
  ws.on("message", async raw => {
    let m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    const p = ws.player;

    if (m.t === "daily") {
      const name = clean(m.name, 14) || "player";
      const wpm = Number(m.wpm);
      dailyList();
      if (wpm > 0 && wpm <= MAX_WPM && wpm > (dailyBoard.get(name) || 0)) dailyBoard.set(name, wpm);
      return reply(ws, { t: "daily", list: dailyList() });
    }
    if (m.t === "create" && !p) {
      const v = await verify(m.token);
      if (!v.ok) return reply(ws, { t: "error", msg: "Sign in required." });
      if (ws.player) return;
      const cap = [2, 8, 16].includes(m.cap) ? m.cap : 2;
      let code = clean(m.code, 8).replace(/ /g, "").toUpperCase();
      if (!code || rooms.has(code)) code = Math.random().toString(36).slice(2, 6).toUpperCase();
      const mods = m.mods || {};
      const room = { code, cap, bots: !!m.bots, mods: { sudden: !!mods.sudden, blind: !!mods.blind, strict: !!mods.strict }, players: new Map(), state: "lobby", round: 0, host: null };
      rooms.set(code, room);
      const me = addPlayer(room, ws, clean(m.name, 14) || "player");
      me.elo = clampElo(m.elo);
      room.host = me.id;
      log(room, me.name + " created the room");
      return sync(room);
    }
    if (m.t === "join" && !p) {
      const v = await verify(m.token);
      if (!v.ok) return reply(ws, { t: "error", msg: "Sign in required." });
      if (ws.player) return;
      const room = rooms.get(clean(m.code, 8).toUpperCase());
      if (!room) return reply(ws, { t: "error", msg: "Room not found." });
      if (room.state !== "lobby" || room.players.size >= room.cap) return reply(ws, { t: "error", msg: "Room is full or already racing." });
      const me = addPlayer(room, ws, clean(m.name, 14) || "player");
      me.elo = clampElo(m.elo);
      log(room, me.name + " joined");
      return sync(room);
    }
    if (!p) return;
    const room = p.room;

    if (m.t === "ready" && room.state === "lobby") { p.status = p.status === "ready" ? "connected" : "ready"; sync(room); }
    if (m.t === "start" && room.host === p.id && room.state === "lobby") {
      if (!room.bots && room.players.size < 2) return reply(ws, { t: "error", msg: "Need another player or enable bots." });
      startRound(room);
    }
    if (room.state !== "racing" || p.out || p.done) return;
    if (m.t === "progress") {
      const pct = Number(m.pct), wpm = Number(m.wpm);
      if (pct >= p.pct && pct <= 1 && wpm >= 0 && wpm <= MAX_WPM) { p.pct = pct; p.wpm = wpm; p.acc = Number(m.acc) || 100; }
      else { p.dq = true; log(room, p.name + " was disqualified"); }
    }
    if (m.t === "finish") {
      p.done = true;
      p.status = "finished";
      p.pct = m.reason === "done" ? 1 : p.pct;
      p.wpm = m.reason === "done" ? Math.min(Number(m.wpm) || 0, MAX_WPM) : 0;
    }
    if (m.t === "flag") { p.dq = true; log(room, p.name + " was flagged by anti-cheat"); }
  });

  ws.on("close", () => {
    const p = ws.player;
    if (!p) return;
    const room = p.room;
    room.players.delete(p.id);
    const left = humans(room);
    if (!left.length) { clearInterval(room.timer); rooms.delete(room.code); return; }
    if (room.host === p.id) room.host = left[0].id;
    log(room, p.name + " left");
    sync(room);
  });
});

server.listen(PORT, () => console.log("keystroke server on " + PORT));
