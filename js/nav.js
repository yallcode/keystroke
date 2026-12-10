window.Nav = (() => {
  const $ = id => document.getElementById(id);
  const views = ["menu", "game", "boards", "account", "settings"];
  let current = "menu";

  function show(name) {
    views.forEach(v => { $("v-" + v).hidden = v !== name; });
    document.querySelector(".topback").hidden = name === "menu";
  }

  function warmupLine() {
    return KS.buildText("words", Math.random).split(" ").slice(0, 12).join(" ");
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
      KS.newTest();
    } else if (target === "multi") {
      show("game");
      $("soloBar").hidden = true;
      $("custom").hidden = true;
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
      if (signedIn) {
        const list = await Auth.top();
        const ol = $("compBoard");
        ol.textContent = "";
        list.forEach(p => {
          const li = document.createElement("li");
          li.textContent = p.name + "  " + p.wpm + " wpm  " + p.acc + "%";
          ol.appendChild(li);
        });
        $("boardNote").textContent = list.length ? "" : "No competitive results yet.";
      }
    } else {
      show(target);
    }
  }

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-go]");
    if (b) go(b.dataset.go);
  });

  show("menu");
  return { go, refresh: () => { if (current !== "menu" && current !== "account" && current !== "settings") go(current); } };
})();
