window.Lobby = (() => {
  const $ = id => document.getElementById(id);
  const url = window.KEYSTROKE_WS || "";
  let ws = null, joined = false, logLines = [];

  const note = text => { $("roomNote").textContent = text; };
  const available = () => /^wss?:\/\//.test(url) && url.indexOf("your-backend") === -1;
  function send(msg) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); }

  function connect(next) {
    if (!available()) {
      note("No race server is connected. GitHub Pages only serves the static client. Deploy server/server.js to Render or Railway and set its wss:// address in config.js.");
      return;
    }
    if (ws && ws.readyState === 1) return next();
    note("connecting");
    let opened = false;
    ws = new WebSocket(url);
    const timer = setTimeout(() => { if (!opened) { note("Could not reach the race server."); ws.close(); } }, 5000);
    ws.onopen = () => { opened = true; clearTimeout(timer); note(""); next(); };
    ws.onerror = () => { if (!opened) note("Could not reach the race server."); };
    ws.onclose = () => { if (opened) note("Disconnected from the race server."); ws = null; joined = false; };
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
      paint($("roster"), m.players);
      paint($("race"), m.players);
    }
    if (m.t === "start") {
      $("roomPanel").hidden = true;
      KS.load(m.text, m.mods);
      KS.countdown();
    }
    if (m.t === "log") addLog(m.msg);
    if (m.t === "error") note(m.msg);
    if (m.t === "daily") KS.showBoard(m.list);
  }

  function mods() {
    return { sudden: $("mSudden").checked, blind: $("mBlind").checked, strict: $("mStrict").checked };
  }

  $("roomBtn").onclick = () => { $("roomPanel").hidden = false; $("name").value = $("name").value || KS.getName(); };
  $("createRoom").onclick = () => connect(() => send({ t: "create", name: KS.getName(), code: $("roomCode").value, cap: Number($("size").value), bots: $("mBots").checked, mods: mods() }));
  $("joinRoom").onclick = () => connect(() => send({ t: "join", name: KS.getName(), code: $("roomCode").value.toUpperCase() }));
  $("readyRoom").onclick = () => connect(() => send({ t: "ready" }));
  $("startRoom").onclick = () => connect(() => send({ t: "start" }));

  const wanted = new URLSearchParams(location.search).get("room");
  if (wanted) { $("roomPanel").hidden = false; $("roomCode").value = wanted.toUpperCase(); }

  return { send };
})();
