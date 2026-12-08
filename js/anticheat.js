const AntiCheat = (() => {
  let armed = false, onFlag = () => {}, lastDown = 0, gaps = [], holds = [], downs = {}, selfMutation = false;

  function stdev(a) {
    const m = a.reduce((x, y) => x + y, 0) / a.length;
    return Math.sqrt(a.reduce((x, y) => x + (y - m) * (y - m), 0) / a.length);
  }
  function flag(reason) {
    if (!armed) return;
    armed = false;
    onFlag(reason);
  }
  function reset() { lastDown = 0; gaps = []; holds = []; downs = {}; }

  function onKeyDown(e) {
    if (!armed) return;
    if (!e.isTrusted) return flag("untrusted-event");
    if (e.key === "F12" || (e.ctrlKey && e.shiftKey && /^[ijc]$/i.test(e.key))) return flag("devtools");
    if (e.repeat) return;
    const t = performance.now();
    if (lastDown) {
      const gap = t - lastDown;
      if (gap < 3) return flag("impossible-interval");
      gaps.push(gap);
      if (gaps.length > 25) { gaps.shift(); if (stdev(gaps) < 1.5) return flag("zero-variance"); }
    }
    lastDown = t;
    downs[e.code] = t;
  }
  function onKeyUp(e) {
    if (!armed) return;
    if (!e.isTrusted) return flag("untrusted-event");
    const down = downs[e.code];
    if (down === undefined) return;
    const hold = performance.now() - down;
    if (hold < 1) return flag("zero-hold");
    holds.push(hold);
    if (holds.length > 25) { holds.shift(); if (stdev(holds) < 0.5) flag("robotic-hold"); }
  }

  function install(handler) {
    onFlag = handler;
    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("keyup", onKeyUp, true);
    document.addEventListener("paste", e => { e.preventDefault(); flag("paste"); }, true);
    document.addEventListener("drop", e => e.preventDefault(), true);
    document.addEventListener("beforeinput", e => {
      if (e.inputType === "insertFromPaste" || (e.data && e.data.length > 1)) { e.preventDefault(); flag("text-jump"); }
    }, true);
    window.addEventListener("blur", () => flag("focus-lost"));
    document.addEventListener("visibilitychange", () => { if (document.hidden) flag("tab-switch"); });
    new MutationObserver(() => { if (!selfMutation) flag("dom-tamper"); })
      .observe(document.getElementById("prompt"), { childList: true, characterData: true, subtree: true });
  }

  return {
    install,
    arm() { reset(); armed = true; },
    disarm() { armed = false; },
    guardedRender(fn) { selfMutation = true; fn(); setTimeout(() => { selfMutation = false; }, 0); },
    verify(done) {
      reset();
      const times = [];
      const handler = e => {
        if (!e.isTrusted) return;
        times.push(performance.now());
        if (times.length === 10) {
          document.removeEventListener("keydown", handler, true);
          const g = times.slice(1).map((t, i) => t - times[i]);
          done(Math.min.apply(null, g) > 8 && stdev(g) > 3);
        }
      };
      document.addEventListener("keydown", handler, true);
    }
  };
})();
