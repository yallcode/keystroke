window.Nav = (() => {
  const $ = id => document.getElementById(id);
  const views = ["menu", "game", "boards", "account", "settings", "privacy", "terms", "contact"];
  let current = "menu";

  function menuStatus() {
    const parts = [];
    const u = window.Auth && Auth.user();
    parts.push(u ? "Signed in as " + (Auth.name() || "player") + ", " + Auth.elo() + " elo" : "Signed out");
    parts.push(/^wss:\/\/\S+$/.test(window.KEYSTROKE_WS || "") ? "Race server ready" : "Race server not configured");
    if (window.Auth && !Auth.configured) parts.push("Accounts not configured");
    if (navigator.onLine === false) parts.push("Offline");
    else if (window.Auth && Auth.syncMessage()) parts.push(Auth.syncMessage().replace(/\.$/, ""));
    $("menuStatus").textContent = parts.join(" \u00b7 ");
  }

  function show(name) {
    document.querySelectorAll(".view").forEach(el => {
      const on = el.id === "v-" + name;
      el.hidden = !on;
      el.style.display = on ? "" : "none";
    });
    document.querySelectorAll(".modal").forEach(m => { if (m.id !== "cheatPanel") m.hidden = true; });
    document.querySelector(".topback").hidden = name === "menu";
    if (name === "menu") menuStatus();
  }

  const warmupLine = () => KS.buildText("words", Math.random).split(" ").slice(0, 12).join(" ");

  function renderBoard(list) {
    const ol = $("compBoard");
    ol.textContent = "";
    (list || []).forEach(p => {
      const li = document.createElement("li");
      li.textContent = p.name + "  " + p.wpm + " wpm  " + p.acc + "%";
      ol.appendChild(li);
    });
  }

  async function go(target) {
    current = target;
    const signedIn = !!(window.Auth && Auth.user());
    KS.stop();
    if (target !== "multi" && window.Lobby) Lobby.leave();
    if (target === "solo") {
      show("game");
      $("soloBar").hidden = false;
      $("gate").hidden = true;
      $("roomPanel").hidden = true;
      $("gameBody").hidden = false;
      $("restart").hidden = false;
      KS.newTest();
    } else if (target === "multi") {
      show("game");
      $("soloBar").hidden = true;
      $("custom").hidden = true;
      $("restart").hidden = true;
      $("gate").hidden = signedIn;
      $("roomPanel").hidden = !signedIn;
      $("gameBody").hidden = !signedIn;
      if (signedIn) {
        KS.load(warmupLine(), {});
        if (window.Lobby) Lobby.refreshStatus();
      }
    } else if (target === "boards") {
      show("boards");
      $("boardGate").hidden = signedIn;
      $("boardBody").hidden = !signedIn;
      if (!signedIn) return;
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem("ks:board")); } catch (e) {}
      renderBoard(saved);
      $("boardNote").textContent = "";
      try {
        const list = await Auth.top();
        if (current !== "boards") return;
        renderBoard(list);
        try { localStorage.setItem("ks:board", JSON.stringify(list)); } catch (e) {}
        $("boardNote").textContent = list.length ? "" : "No competitive results yet.";
      } catch (e) {
        if (current === "boards") $("boardNote").textContent = saved ? "Firestore is offline. Showing the last saved leaderboard." : "Firestore is offline. The leaderboard is unavailable right now.";
      }
    } else {
      show(target);
    }
  }

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-go]");
    if (b) go(b.dataset.go);
  });
  window.addEventListener("online", menuStatus);
  window.addEventListener("offline", menuStatus);

  show("menu");
  const startHash = location.hash.slice(1);
  if (["privacy", "terms", "contact"].indexOf(startHash) !== -1) setTimeout(() => go(startHash), 0);
  return {
    go,
    active: () => current,
    menuStatus,
    refresh: () => { if (current === "boards" || current === "multi") go(current); }
  };
})();
