window.Lobby = (() => {
  const $ = id => document.getElementById(id);
  const url = window.KEYSTROKE_WS || "";
  let ws = null, joined = false, logLines = [];

  const note = text => { $("roomNote").textContent = text; };
  const available = () => /^wss:\/\/[^\s]+$/.test(url);
  const status = text => { $("netStatus").textContent = text; };
  function refreshStatus() {
    status(available() ? "Race server: " + url.replace("wss://", "") + (ws && ws.readyState === 1 ? " (connected)" : " (not connected yet)") : "Race server: not configured. Set a wss:// address in config.js to enable rooms.");
  }
  function leave() { if (ws) ws.close(); ws = null; joined = false; refreshStatus(); }
  function send(msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }

  function connect(next) {
    if (!available()) {
      note("No race server is configured. GitHub Pages only serves the static client. Deploy server/server.js to Render or Railway and set its wss:// address in config.js.");
      return;
    }
    if (ws && ws.readyState === 1) return next();
    note("connecting");
    let opened = false;
    ws = new WebSocket(url);
    const timer = setTimeout(() => { if (!opened) { note("Could not reach the race server."); ws.close(); } }, 5000);
    ws.onopen = () => { opened = true; clearTimeout(timer); note(""); refreshStatus(); next(); };
    ws.onerror = () => { if (!opened) note("Could not reach the race server."); };
    ws.onclose = () => { if (opened) note("Disconnected from the race server."); ws = null; joined = false; refreshStatus(); };
    ws.onmessage = e => handle(JSON.parse(e.data));
  }

  function paint(el, players) {
    el.textContent = "";
    players.forEach(p => {
      const row = document.createElement("div");
      row.className = "rl";
      row.textContent = p.name + "  " + p.elo + " elo  " + p.status + "  " + p.wpm + " wpm  " + p.acc + "%";
      const bar = document.createElement("div");
      bar.className = "bar";
      const fill = document.createElement("i");
      fill.style.width = Math.round(p.pct * 100) + "%";
      bar.appendChild(fill);
      el.appendChild(row);
      el.appendChild(bar);
    });
  }

  function addLog(line) {
    logLines.push(line);
    logLines = logLines.slice(-6);
    $("log").textContent = logLines.join("\n");
    $("log").style.whiteSpace = "pre-line";
  }

  function handle(m) {
    if (m.t === "room") {
      if (!joined) {
        joined = true;
        KS.load(KS.buildText("words", Math.random).split(" ").slice(0, 12).join(" "), {});
        $("warm").textContent = "Warmup: type the line on the page while you wait for the host to start.";
      }
      const link = location.origin + location.pathname + "?room=" + m.code;
      $("roomInfo").textContent = "room " + m.code + "  " + m.state + "  " + link;
      $("roomCode").value = m.code;
      $("roomPanel").hidden = m.state === "racing";
      paint($("roster"), m.players);
      paint($("race"), m.players);
    }
    if (m.t === "start") {
      $("roomPanel").hidden = true;
      KS.load(m.text, m.mods);
      KS.countdown();
    }
    if (m.t === "log") addLog(m.msg);
    if (m.t === "result" && window.Auth) Auth.record({ wpm: m.wpm, acc: m.acc, rank: m.rank, delta: m.delta });
    if (m.t === "error") note(m.msg);
    if (m.t === "daily") KS.showBoard(m.list);
  }

  function mods() {
    return { sudden: $("mSudden").checked, blind: $("mBlind").checked, strict: $("mStrict").checked };
  }

  function signedIn() {
    if (window.Auth && Auth.user()) return true;
    note("Sign in to create or join rooms.");
    return false;
  }
  async function act(msg) {
    if (!signedIn()) return;
    const token = await Auth.token();
    connect(() => send(Object.assign({ token, name: KS.getName(), elo: Auth.elo() }, msg)));
  }
  $("createRoom").onclick = () => act({ t: "create", code: $("roomCode").value, cap: Number($("size").value), bots: $("mBots").checked, mods: mods() });
  $("joinRoom").onclick = () => act({ t: "join", code: $("roomCode").value.toUpperCase() });
  $("readyRoom").onclick = () => act({ t: "ready" });
  $("startRoom").onclick = () => act({ t: "start" });

  const wanted = new URLSearchParams(location.search).get("room");
  if (wanted) { $("roomCode").value = wanted.toUpperCase(); Nav.go("multi"); }

  refreshStatus();
  return { send, inRoom: () => joined, leave, refreshStatus };
})();
