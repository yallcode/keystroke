(() => {
  const $ = id => document.getElementById(id);
  const S = { text: "", pos: 0, wrong: [], typed: 0, mistakes: 0, start: 0, running: false, samples: [], keys: {}, prevT: 0, mods: {}, tick: 0, locked: false, times: [], ghost: null, ghostIdx: -1, ghostTick: 0, daily: false, done: false, gaps: [], weak: [] };
  const promptEl = $("prompt");
  let spans = [];
  const onGame = () => !!(window.Nav && (Nav.active() === "solo" || Nav.active() === "multi") && !$("gameBody").hidden);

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
        const base = i < S.pos ? (S.wrong[i] ? "bad" : "ok") : i === S.pos ? "cur" : "";
        s.className = S.ghost && i === S.ghostIdx ? base + " ghost" : base;
      });
    });
  }

  function load(text, mods, daily) {
    clearInterval(S.tick);
    clearInterval(S.ghostTick);
    Object.assign(S, { text, pos: 0, wrong: [], typed: 0, mistakes: 0, start: 0, running: false, samples: [], keys: {}, prevT: 0, mods: mods || {}, times: [], ghost: loadGhost(text), ghostIdx: -1, daily: !!daily, done: false, gaps: [] });
    AntiCheat.disarm();
    $("result").hidden = true;
    $("graph").getContext("2d").clearRect(0, 0, 640, 160);
    $("runNote").textContent = "";
    $("wpm").textContent = "0";
    $("acc").textContent = "100";
    render();
  }
  function newTest() {
    const mode = $("mode").value;
    $("custom").hidden = mode !== "custom";
    if (mode === "custom") { load($("custom").value.trim() || "Paste your own text above, then press tab.", {}); return; }
    const daily = mode === "daily";
    const rand = daily ? seeded(hash(dayKey())) : Math.random;
    load(buildText(daily ? "words" : mode, rand), {}, daily);
  }

  const wrongCount = () => S.wrong.filter(Boolean).length;
  function liveWpm() {
    const minutes = Math.max(performance.now() - S.start, 1000) / 60000;
    const correct = S.pos - wrongCount();
    return Math.round(correct / 5 / minutes);
  }
  const MAX_WPM = 260;
  function resetRun(message) {
    if (window.Lobby && Lobby.inRoom()) send({ t: "flag", reason: "unrealistic-speed" });
    const text = S.text, mods = S.mods, daily = S.daily;
    clearInterval(S.tick);
    clearInterval(S.ghostTick);
    AntiCheat.disarm();
    load(text, mods, daily);
    $("runNote").textContent = message;
  }
  const accuracy = () => S.typed ? Math.round(((S.typed - S.mistakes) / S.typed) * 100) : 100;

  const dayKey = () => new Date().toISOString().slice(0, 10);
  function store(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {}
    return null;
  }
  function getName() {
    let n = (window.Auth && Auth.name()) || store("ks:name");
    if (!n) n = "player" + (100 + Math.floor(Math.random() * 900));
    store("ks:name", n);
    return n;
  }
  function loadGhost(text) {
    try { return JSON.parse(store("ks:ghost:" + hash(text))) || null; } catch (e) { return null; }
  }
  function saveGhost() {
    const best = loadGhost(S.text);
    if (!best || S.times[S.times.length - 1] < best[best.length - 1]) store("ks:ghost:" + hash(S.text), JSON.stringify(S.times));
  }
  function saveDaily(w) {
    const k = "ks:lb:" + dayKey();
    let list = [];
    try { list = JSON.parse(store(k)) || []; } catch (e) {}
    list.push({ name: getName(), wpm: w });
    list.sort((a, b) => b.wpm - a.wpm);
    list = list.slice(0, 10);
    store(k, JSON.stringify(list));
    return list;
  }
  function showBoard(list) {
    const ol = $("lb");
    ol.textContent = "";
    list.forEach(p => {
      const li = document.createElement("li");
      li.textContent = p.name + "  " + p.wpm + " wpm";
      ol.appendChild(li);
    });
  }
  function countdown() {
    let n = 3;
    S.locked = true;
    $("wpm").textContent = n;
    const cd = setInterval(() => {
      n--;
      $("wpm").textContent = n || "go";
      if (!n) { clearInterval(cd); S.locked = false; }
    }, 1000);
  }

  function begin(t) {
    S.running = true;
    S.start = t;
    AntiCheat.arm();
    if (S.ghost) S.ghostTick = setInterval(() => {
      const el = performance.now() - S.start;
      let n = 0;
      while (n < S.ghost.length && S.ghost[n] <= el) n++;
      if (n !== S.ghostIdx) { S.ghostIdx = n; paintCursor(); }
    }, 100);
    S.tick = setInterval(() => {
      const w = liveWpm();
      if (w > MAX_WPM) return resetRun("Run reset: that speed is not realistic. Release keys between presses.");
      S.samples.push(w);
      $("wpm").textContent = w;
      $("acc").textContent = accuracy();
      send({ t: "progress", pct: S.pos / S.text.length, wpm: w, acc: accuracy() });
    }, 1000);
  }

  function typeChar(ch, t) {
    if (S.locked || S.done || !onGame() || S.pos >= S.text.length) return;
    if (!S.running) begin(t);
    if (S.mods.strict && wrongCount() > 0) return;
    const expected = S.text[S.pos];
    const isWrong = ch !== expected;
    const stat = S.keys[expected] || (S.keys[expected] = { n: 0, ms: 0, miss: 0 });
    stat.n++;
    const gap = S.prevT ? t - S.prevT : 1000;
    if (S.prevT) stat.ms += gap;
    S.prevT = t;
    S.gaps.push(gap);
    if (S.gaps.length > 12) S.gaps.shift();
    if (S.gaps.length === 12 && Math.max.apply(null, S.gaps) < 25) return resetRun("Run reset: key timing was not realistic.");
    S.typed++;
    if (isWrong) { S.mistakes++; stat.miss++; }
    S.wrong[S.pos] = isWrong;
    S.times[S.pos] = t - S.start;
    S.pos++;
    KeySound.play($("sound").value, isWrong);
    paintCursor();
    if (isWrong && S.mods.sudden) return finish("eliminated");
    if (S.pos >= S.text.length) finish("done");
  }
  function backspace() {
    if (S.pos === 0 || S.locked || S.done || !onGame()) return;
    S.pos--;
    S.wrong[S.pos] = false;
    paintCursor();
  }

  function finish(reason) {
    S.done = true;
    clearInterval(S.tick);
    S.running = false;
    clearInterval(S.ghostTick);
    AntiCheat.disarm();
    const w = liveWpm();
    if (w > MAX_WPM) { S.done = false; return resetRun("Run reset: that speed is not realistic."); }
    S.samples.push(w);
    $("wpm").textContent = w;
    $("acc").textContent = accuracy();
    send({ t: "finish", wpm: w, acc: accuracy(), reason });
    if (reason === "done" && window.Auth && !(window.Lobby && Lobby.inRoom())) Auth.record({ solo: true, wpm: w, acc: accuracy() });
    if (reason === "done") {
      saveGhost();
      if (S.daily) { send({ t: "daily", name: getName(), wpm: w }); showBoard(saveDaily(w)); }
    }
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
    const rows = Object.keys(S.keys).filter(k => k && k !== "undefined" && k !== "null" && k.trim() !== "").map(k => ({ k, avg: S.keys[k].ms / Math.max(S.keys[k].n, 1), miss: S.keys[k].miss }));
    S.weak = rows.sort((a, b) => b.avg + b.miss * 200 - (a.avg + a.miss * 200)).slice(0, 5).map(r => r.k);
    $("weak").textContent = S.weak.length ? "weakest keys: " + S.weak.join("  ") : "";
  }
  $("drill").onclick = () => {
    if (Nav.active() !== "solo") return;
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
    if (!onGame() || document.querySelector(".modal:not([hidden])")) return;
    const tag = e.target.tagName;
    if ((tag === "INPUT" && e.target.id !== "sink") || tag === "TEXTAREA" || tag === "SELECT" || e.target.isContentEditable) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Tab") { if (Nav.active() === "solo") { e.preventDefault(); newTest(); } return; }
    if (e.key === "Backspace") { e.preventDefault(); backspace(); return; }
    if (e.key.length !== 1) return;
    e.preventDefault();
    if (e.repeat) return;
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
  document.querySelectorAll(".close").forEach(b => b.onclick = () => { b.closest(".overlay,.side").hidden = true; });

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

  function send(msg) { if (window.Lobby) Lobby.send(msg); }
  const stop = () => { clearInterval(S.tick); clearInterval(S.ghostTick); S.running = false; AntiCheat.disarm(); };
  window.KS = { S, load, getName, countdown, showBoard, open, buildText, newTest, stop };
  $("restart").onclick = () => { if (Nav.active() === "solo") newTest(); };
  $("custom").addEventListener("change", newTest);
  newTest();
})();
