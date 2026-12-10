window.Auth = (() => {
  const $ = id => document.getElementById(id);
  const cfg = window.FIREBASE_CONFIG || {};
  const configured = !!(window.firebase && cfg.apiKey);
  const blank = { matches: 0, wins: 0, elo: 1000, bestWpm: 0, acc: 0 };
  let auth = null, db = null, user = null, profile = null;

  const note = t => { $("authNote").textContent = t; };

  function paint() {
    $("who").textContent = user ? user.displayName || user.email : "signed out";
    $("authForm").hidden = !!user || !configured;
    $("profileBox").hidden = !user;
    if (!configured) note("Accounts are not set up yet. Add your Firebase web config to config.js.");
    if (user) {
      const p = profile || blank;
      $("pName").textContent = user.displayName || user.email;
      $("sWpm").textContent = p.bestWpm;
      $("sAcc").textContent = p.acc;
      $("sElo").textContent = p.elo;
      $("sWins").textContent = p.wins;
      $("sMatches").textContent = p.matches;
    }
    if (window.Nav) Nav.refresh();
  }

  async function loadProfile() {
    const snap = await db.collection("users").doc(user.uid).get();
    profile = snap.exists ? Object.assign({}, blank, snap.data()) : Object.assign({}, blank);
    paint();
  }

  async function run(fn) {
    note("");
    try { await fn(); } catch (e) { note(e.message); }
  }

  async function record(r) {
    if (!db || !user) return;
    const uref = db.collection("users").doc(user.uid);
    const lref = db.collection("competitive").doc(user.uid);
    try {
      await db.runTransaction(async t => {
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
      });
      await loadProfile();
    } catch (e) {}
  }

  async function top() {
    if (!db) return [];
    const snap = await db.collection("competitive").orderBy("wpm", "desc").limit(10).get();
    return snap.docs.map(d => d.data());
  }

  $("doLogin").onclick = () => run(() => auth.signInWithEmailAndPassword($("authEmail").value, $("authPass").value));
  $("doSignup").onclick = () => run(async () => {
    const cred = await auth.createUserWithEmailAndPassword($("authEmail").value, $("authPass").value);
    await cred.user.updateProfile({ displayName: $("authName").value.trim() || "player" });
    user = auth.currentUser;
    await loadProfile();
  });
  $("doLogout").onclick = () => run(() => auth.signOut());

  if (configured) {
    firebase.initializeApp(cfg);
    auth = firebase.auth();
    db = firebase.firestore();
    auth.onAuthStateChanged(async u => {
      user = u;
      profile = null;
      if (u) { try { await loadProfile(); } catch (e) { paint(); } } else paint();
    });
  }
  paint();

  return {
    user: () => user,
    name: () => (user ? user.displayName || "player" : null),
    elo: () => (profile ? profile.elo : 1000),
    token: () => (user ? user.getIdToken() : Promise.resolve("")),
    configured,
    record,
    top
  };
})();
