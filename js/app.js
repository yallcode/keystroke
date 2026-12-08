(() => {
  const $ = id => document.getElementById(id);
  const S = { text: "", pos: 0, wrong: [], typed: 0, mistakes: 0, start: 0, running: false, samples: [], keys: {}, prevT: 0, mods: {}, tick: 0, ws: null, id: null, host: false, locked: false };
  const promptEl = $("prompt");
  let spans = [];

  function seeded(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(s) {
    let h = 2166136261;
    for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function buildText(mode, rand) {
    const P = TextPools;
    const pick = list => list[Math.floor(rand() * list.length)];
    if (mode === "quotes") return pick(P.quotes);
    if (mode === "code") return pick(P.code);
    const out = [];
    for (let i = 0; i < 40; i++) {
      let w = pick(P.words);
      if (mode === "punct") w = pick(["", "(", "\""]) + w + pick(["", ",", ".", ";", ")", "!"]);
      out.push(w);
    }
    return out.join(" ");
  }

  function render() {
    AntiCheat.guardedRender(() => {
      promptEl.textContent = "";
      spans = S.text.split("").map(ch => {
        const s = document.createElement("span");
        s.textContent = ch;
        promptEl.appendChild(s);
        return s;
      });
      promptEl.classList.toggle("blind", !!S.mods.blind);
      paintCursor();
    });
  }
  function paintCursor() {
    AntiCheat.guardedRender(() => {
      spans.forEach((s, i) => {
        s.className = i < S.pos ? (S.wrong[i] ? "bad" : "ok") : i === S.pos ? "cur" : "";
      });
    });
  }

  function load(text, mods) {
    clearInterval(S.tick);
    Object.assign(S, { text, pos: 0, wrong: [], typed: 0, mistakes: 0, start: 0, running: false, samples: [], keys: {}, prevT: 0, mods: mods || {} });
    AntiCheat.disarm();
    $("result").hidden = true;
    $("wpm").textContent = "0";
    $("acc").textContent = "100";
    render();
  }
  function newTest() {
    const mode = $("mode").value;
    const rand = mode === "daily" ? seeded(hash(new Date().toISOString().slice(0, 10))) : Math.random;
    load(buildText(mode === "daily" ? "words" : mode, rand), {});
  }

  const wrongCount = () => S.wrong.filter(Boolean).length;
  function liveWpm() {
    const minutes = (performance.now() - S.start) / 60000;
    const correct = S.pos - wrongCount();
    return minutes > 0 ? Math.round(correct / 5 / minutes) : 0;
  }
  const accuracy = () => S.typed ? Math.round(((S.typed - S.mistakes) / S.typed) * 100) : 100;

  function begin(t) {
    S.running = true;
    S.start = t;
    AntiCheat.arm();
    S.tick = setInterval(() => {
      const w = liveWpm();
      S.samples.push(w);
      $("wpm").textContent = w;
      $("acc").textContent = accuracy();
      send({ t: "progress", pct: S.pos / S.text.length, wpm: w, acc: accuracy() });
    }, 1000);
  }

  function typeChar(ch, t) {
    if (S.locked) return;
    if (!S.running) begin(t);
    if (S.mods.strict && wrongCount() > 0) return;
    const expected = S.text[S.pos];
    const isWrong = ch !== expected;
    const stat = S.keys[expected] || (S.keys[expected] = { n: 0, ms: 0, miss: 0 });
    stat.n++;
    if (S.prevT) stat.ms += t - S.prevT;
    S.prevT = t;
    S.typed++;
    if (isWrong) { S.mistakes++; stat.miss++; }
    S.wrong[S.pos] = isWrong;
    S.pos++;
    KeySound.play($("sound").value, isWrong);
    paintCursor();
    if (isWrong && S.mods.sudden) return finish("eliminated");
    if (S.pos >= S.text.length) finish("done");
  }
  function backspace() {
    if (S.pos === 0 || S.locked) return;
    S.pos--;
    S.wrong[S.pos] = false;
    paintCursor();
  }

  function finish(reason) {
    clearInterval(S.tick);
    S.running = false;
    AntiCheat.disarm();
    const w = liveWpm();
    S.samples.push(w);
    $("wpm").textContent = w;
    $("acc").textContent = accuracy();
    send({ t: "finish", wpm: w, acc: accuracy(), reason });
    showResult(reason);
  }

  function showResult() {
    $("result").hidden = false;
    const cv = $("graph"), g = cv.getContext("2d");
    g.clearRect(0, 0, cv.width, cv.height);
    const max = Math.max.apply(null, S.samples.concat([1]));
    g.strokeStyle = "#f59e0b";
    g.beginPath();
    S.samples.forEach((v, i) => {
      const x = (i / Math.max(S.samples.length - 1, 1)) * (cv.width - 20) + 10;
      const y = cv.height - 10 - (v / max) * (cv.height - 20);
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    });
    g.stroke();
    const rows = Object.keys(S.keys).map(k => ({ k, avg: S.keys[k].ms / Math.max(S.keys[k].n, 1), miss: S.keys[k].miss }));
    S.weak = rows.sort((a, b) => b.avg + b.miss * 200 - (a.avg + a.miss * 200)).slice(0, 5).map(r => r.k);
    $("weak").textContent = "weakest keys: " + S.weak.map(k => k === " " ? "space" : k).join("  ");
  }
  $("drill").onclick = () => {
    const pool = S.weak.filter(k => k !== " ");
    if (!pool.length) return;
    const groups = [];
    for (let i = 0; i < 30; i++) {
      let w = "";
      for (let j = 0; j < 4; j++) w += pool[Math.floor(Math.random() * pool.length)];
      groups.push(w);
    }
    load(groups.join(" "), {});
  };

  document.addEventListener("keydown", e => {
    if (document.querySelector(".overlay:not([hidden])")) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Tab") { e.preventDefault(); newTest(); return; }
    if (e.key === "Backspace") { e.preventDefault(); backspace(); return; }
    if (e.key.length !== 1) return;
    e.preventDefault();
    typeChar(e.key, performance.now());
  });
  $("sink").addEventListener("beforeinput", e => {
    if (e.inputType === "insertText" && e.data && e.data.length === 1) typeChar(e.data, performance.now());
    if (e.inputType === "deleteContentBackward") backspace();
    e.preventDefault();
  });
  promptEl.addEventListener("click", () => { if (!$("console").checked) $("sink").focus(); });

  $("lowspec").onchange = e => document.body.classList.toggle("low", e.target.checked);
  $("console").onchange = e => {
    const sink = $("sink");
    sink.readOnly = e.target.checked;
    sink.setAttribute("inputmode", e.target.checked ? "none" : "text");
    if (e.target.checked) sink.blur();
  };
  $("mode").onchange = newTest;

  function open(id) { $(id).hidden = false; }
  document.querySelectorAll(".close").forEach(b => b.onclick = () => { b.closest(".overlay").hidden = true; });

  $("calibrate").onclick = () => {
    open("calPanel");
    const held = new Set(), lat = [];
    let maxHeld = 0;
    const down = e => {
      const t0 = performance.now();
      held.add(e.code);
      maxHeld = Math.max(maxHeld, held.size);
      requestAnimationFrame(() => {
        lat.push(performance.now() - t0);
        const avg = lat.reduce((a, b) => a + b, 0) / lat.length;
        $("calOut").textContent = "frame latency " + avg.toFixed(1) + " ms, rollover " + maxHeld + " keys";
      });
    };
    const up = e => held.delete(e.code);
    document.addEventListener("keydown", down);
    document.addEventListener("keyup", up);
    $("calPanel").querySelector(".close").addEventListener("click", () => {
      document.removeEventListener("keydown", down);
      document.removeEventListener("keyup", up);
    }, { once: true });
  };

  AntiCheat.install(reason => {
    clearInterval(S.tick);
    S.locked = true;
    S.running = false;
    send({ t: "flag", reason });
    $("verifyMsg").textContent = "";
    open("cheatPanel");
  });
  $("reverify").onclick = () => {
    $("verifyMsg").textContent = "Type any 10 keys at a natural pace.";
    AntiCheat.verify(ok => {
      if (ok) { $("cheatPanel").hidden = true; S.locked = false; newTest(); }
      else $("verifyMsg").textContent = "Input did not look human. Try again.";
      if (!ok) $("reverify").click();
    });
  };

  function send(msg) { if (S.ws && S.ws.readyState === 1) S.ws.send(JSON.stringify(msg)); }
  function connect(onOpen) {
    if (S.ws && S.ws.readyState === 1) return onOpen();
    S.ws = new WebSocket(window.KEYSTROKE_WS);
    S.ws.onopen = onOpen;
    S.ws.onmessage = ev => handle(JSON.parse(ev.data));
    S.ws.onclose = () => { $("roomInfo").textContent = "disconnected"; };
  }
  function handle(m) {
    if (m.t === "room") {
      S.id = m.you;
      S.host = m.host === m.you;
      $("roomInfo").textContent = "room " + m.code + ", players: " + m.players.length;
      $("roomCode").value = m.code;
    }
    if (m.t === "start") {
      $("roomPanel").hidden = true;
      load(m.text, m.mods);
      S.locked = true;
      let n = 3;
      $("wpm").textContent = n;
      const cd = setInterval(() => {
        n--;
        $("wpm").textContent = n || "go";
        if (!n) { clearInterval(cd); S.locked = false; }
      }, 1000);
    }
    if (m.t === "board") {
      $("race").innerHTML = "";
      m.players.forEach(p => {
        const row = document.createElement("div");
        row.className = "rl";
        row.textContent = p.name + (p.dq ? " (disqualified)" : "") + " " + p.wpm + " wpm " + p.acc + "%";
        const bar = document.createElement("div");
        bar.className = "bar";
        bar.innerHTML = "<i style='width:" + Math.round(p.pct * 100) + "%'></i>";
        $("race").appendChild(row);
        $("race").appendChild(bar);
      });
    }
  }
  $("roomBtn").onclick = () => open("roomPanel");
  $("createRoom").onclick = () => connect(() => send({ t: "create", mods: { sudden: $("mSudden").checked, blind: $("mBlind").checked, strict: $("mStrict").checked } }));
  $("joinRoom").onclick = () => connect(() => send({ t: "join", code: $("roomCode").value.toUpperCase() }));
  $("startRoom").onclick = () => send({ t: "start" });

  newTest();
})();
