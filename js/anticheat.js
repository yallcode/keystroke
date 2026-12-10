const AntiCheat = (() => {
  const WINDOW = 50;
  let suspiciousGaps = 0, suspiciousHolds = 0, armed = false, onFlag = () => {}, lastDown = 0, gaps = [], holds = [], downs = {}, observer = null;

  function stdev(a) {
    const m = a.reduce((x, y) => x + y, 0) / a.length;
    return Math.sqrt(a.reduce((x, y) => x + (y - m) * (y - m), 0) / a.length);
  }
  function push(list, v) { list.push(v); if (list.length > WINDOW) list.shift(); }
  function flag(reason) {
    if (!armed) return;
    armed = false;
    onFlag(reason);
  }
  function reset() { suspiciousGaps = 0; suspiciousHolds = 0; lastDown = 0; gaps = []; holds = []; downs = {}; }

  function onKeyDown(e) {
    if (!armed) return;
    if (!e.isTrusted) return flag("untrusted-event");
    if (e.key === "F12" || (e.ctrlKey && e.shiftKey && /^[ijc]$/i.test(e.key))) return flag("devtools");
    if (e.repeat) return;
    const t = performance.now();
    if (lastDown) {
      const gap = t - lastDown;
      if (gap > 2000) gaps = [];
      else if (Object.keys(downs).length <= 4) push(gaps, gap);
      suspiciousGaps = gaps.length === WINDOW && stdev(gaps) < 0.8 && gaps.reduce((a, b) => a + b, 0) / WINDOW > 15 ? suspiciousGaps + 1 : 0;
      if (suspiciousGaps >= 10) return flag("bot-timing");
    }
    lastDown = t;
    downs[e.code] = t;
  }
  function onKeyUp(e) {
    if (!armed) return;
    if (!e.isTrusted) return flag("untrusted-event");
    if (downs[e.code] === undefined) return;
    push(holds, performance.now() - downs[e.code]);
    delete downs[e.code];
    suspiciousHolds = holds.length === WINDOW && stdev(holds) < 0.3 && holds.reduce((a, b) => a + b, 0) / WINDOW > 5 ? suspiciousHolds + 1 : 0;
    if (suspiciousHolds >= 10) flag("bot-hold");
  }

  function install(handler) {
    onFlag = handler;
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("keyup", onKeyUp, true);
    document.addEventListener("paste", e => { e.preventDefault(); flag("paste"); }, true);
    document.addEventListener("drop", e => { e.preventDefault(); flag("drop"); }, true);
    document.addEventListener("beforeinput", e => {
      if (e.isComposing) return;
      if (e.inputType === "insertFromPaste" || (e.data && e.data.length > 1)) { e.preventDefault(); flag("text-jump"); }
    }, true);
    window.addEventListener("blur", () => flag("focus-lost"));
    document.addEventListener("visibilitychange", () => { if (document.hidden) flag("tab-switch"); });
    observer = new MutationObserver(() => flag("dom-tamper"));
    observer.observe(document.getElementById("prompt"), { childList: true, characterData: true, subtree: true });
  }

  return {
    install,
    arm() { reset(); armed = true; },
    disarm() { armed = false; },
    guardedRender(fn) { fn(); if (observer) observer.takeRecords(); },
    verify(done) {
      reset();
      const times = [];
      const handler = e => {
        if (!e.isTrusted) return;
        times.push(performance.now());
        if (times.length === 10) {
          document.removeEventListener("keydown", handler, true);
          const g = times.slice(1).map((t, i) => t - times[i]);
          done(Math.min.apply(null, g) > 5 && stdev(g) > 2);
        }
      };
      document.addEventListener("keydown", handler, true);
    }
  };
})();
