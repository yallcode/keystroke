const KeySound = (() => {
  const profiles = {
    blue: { f: 2400, d: 0.035, g: 0.25, t: "square" },
    red: { f: 900, d: 0.05, g: 0.18, t: "triangle" },
    topre: { f: 420, d: 0.07, g: 0.3, t: "sine" },
    error: { f: 160, d: 0.09, g: 0.2, t: "sawtooth" }
  };
  let ctx = null;
  function play(name, isError) {
    const p = isError ? profiles.error : profiles[name];
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!p || !AC) return;
    ctx = ctx || new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = p.t;
    osc.frequency.value = p.f;
    gain.gain.setValueAtTime(p.g, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + p.d);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + p.d);
  }
  return { play };
})();
