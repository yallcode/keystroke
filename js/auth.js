window.Auth = (() => {
  const $ = id => document.getElementById(id);
  const cfg = window.FIREBASE_CONFIG || {};
  const configured = !!(window.firebase && cfg.apiKey);
  const blank = { matches: 0, wins: 0, elo: 1000, bestWpm: 0, acc: 0 };
  let auth = null, db = null, user = null, profile = null, syncMsg = "", lastSigned = null, settle = () => {};
  const ready = new Promise(r => { settle = r; });

  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
  const note = t => { $("authNote").textContent = t; };

  let cached = configured ? read("ks:user") : null;
  if (cached) profile = Object.assign({}, blank, read("ks:profile") || {});
  const who = () => user || cached;

  function setSync(msg) {
    syncMsg = msg;
    $("syncNote").textContent = msg;
    if (window.Nav) Nav.menuStatus();
  }

  function paint() {
    const u = who();
    $("who").textContent = u ? u.displayName || u.email : "signed out";
    $("authForm").hidden = !!u || !configured;
    $("profileBox").hidden = !u;
    $("syncNote").textContent = syncMsg;
    if (window.Nav) Nav.menuStatus();
    if (!configured) note("Accounts are not set up yet. Add your Firebase web config to config.js.");
    if (u) {
      const p = profile || blank;
      $("pName").textContent = u.displayName || u.email;
      $("sWpm").textContent = p.bestWpm;
      $("sAcc").textContent = p.acc;
      $("sElo").textContent = p.elo;
      $("sWins").textContent = p.wins;
      $("sMatches").textContent = p.matches;
    }
    const signed = !!u;
    if (signed !== lastSigned) { lastSigned = signed; if (window.Nav) Nav.refresh(); }
  }

  async function loadProfile() {
    if (!user) return;
    try {
      const snap = await timeout(db.collection("users").doc(user.uid).get(), 6000);
      profile = Object.assign({}, blank, snap.exists ? snap.data() : {});
      write("ks:profile", profile);
      setSync("");
    } catch (e) {
      setSync("Firestore is offline. Showing saved stats.");
    }
    paint();
  }

  async function run(fn) {
    note("");
    try { await fn(); } catch (e) { note(e.message); }
  }

  async function record(r) {
    if (!db || !user) return;
    const uref = db.collection("users").doc(user.uid);
    const lref = db.collection("leaderboard").doc(user.uid);
    try {
      await timeout(db.runTransaction(async t => {
        const us = await t.get(uref);
        const ls = r.solo ? null : await t.get(lref);
        const d = Object.assign({}, blank, us.exists ? us.data() : {});
        const next = Object.assign({}, d, { name: user.displayName || "player", bestWpm: Math.max(d.bestWpm, r.wpm) });
        if (!r.solo) {
          next.matches = d.matches + 1;
          next.wins = d.wins + (r.rank === 0 ? 1 : 0);
          next.elo = d.elo + r.delta;
          next.acc = Math.round((d.acc * d.matches + r.acc) / next.matches);
          if (!ls.exists || ls.data().wpm < r.wpm) t.set(lref, { uid: user.uid, name: next.name, wpm: r.wpm, acc: r.acc, ts: Date.now() });
        }
        t.set(uref, next);
      }), 8000);
      await loadProfile();
    } catch (e) {
      setSync("Could not save this result: Firestore is offline.");
    }
  }

  function top() {
    if (!db) return Promise.reject(new Error("offline"));
    return timeout(db.collection("leaderboard").orderBy("wpm", "desc").limit(10).get(), 6000).then(s => s.docs.map(d => d.data()));
  }

  $("doLogin").onclick = () => run(() => auth.signInWithEmailAndPassword($("authEmail").value, $("authPass").value));
  $("doSignup").onclick = () => run(async () => {
    const cred = await auth.createUserWithEmailAndPassword($("authEmail").value, $("authPass").value);
    const name = $("authName").value.trim() || "player";
    await cred.user.updateProfile({ displayName: name });
    cached = { uid: cred.user.uid, displayName: name, email: cred.user.email };
    write("ks:user", cached);
    paint();
  });
  $("doLogout").onclick = () => run(() => auth.signOut());

  window.addEventListener("offline", () => setSync("You are offline. Showing saved stats."));
  window.addEventListener("online", () => { setSync(""); loadProfile(); });

  if (configured) {
    firebase.initializeApp(cfg);
    auth = firebase.auth();
    db = firebase.firestore();
    auth.onAuthStateChanged(u => {
      user = u;
      settle();
      if (u) {
        cached = { uid: u.uid, displayName: u.displayName, email: u.email };
        write("ks:user", cached);
        paint();
        loadProfile();
      } else {
        cached = null;
        profile = null;
        write("ks:user", null);
        write("ks:profile", null);
        paint();
      }
    });
  }
  paint();

  return {
    user: who,
    name: () => (who() ? who().displayName || "player" : null),
    elo: () => (profile ? profile.elo : 1000),
    token: async () => {
      if (!configured) return "";
      try { await timeout(ready, 8000); } catch (e) {}
      return user ? user.getIdToken() : "";
    },
    configured,
    syncMessage: () => syncMsg,
    record,
    top
  };
})();
