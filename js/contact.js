(() => {
  const $ = id => document.getElementById(id);
  const cfg = window.KEYSTROKE_CONTACT || {};
  const email = cfg.email || "yallcc.info@gmail.com";
  const operator = cfg.operator || "[Your name]";

  document.querySelectorAll(".mail").forEach(a => { a.textContent = email; a.href = "mailto:" + email; });
  document.querySelectorAll(".op").forEach(s => { s.textContent = operator; });
  $("year").textContent = new Date().getFullYear();

  const note = text => { $("cNote").textContent = text; };

  $("contactForm").addEventListener("submit", async e => {
    e.preventDefault();
    if ($("cHp").value) { note("Thanks, your message was sent."); return; }
    const name = $("cName").value.trim(), from = $("cEmail").value.trim(), msg = $("cMsg").value.trim();
    if (name.length < 2) return note("Please enter your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from)) return note("Please enter a valid email address.");
    if (msg.length < 10) return note("Your message is too short.");
    const button = e.target.querySelector("button");
    button.disabled = true;
    setTimeout(() => { button.disabled = false; }, 5000);
    if (cfg.endpoint) {
      try {
        const res = await fetch(cfg.endpoint, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ name, email: from, message: msg }) });
        note(res.ok ? "Thanks, your message was sent." : "Could not send your message. Please email " + email + ".");
        if (res.ok) e.target.reset();
      } catch (err) { note("Could not send your message. Please email " + email + "."); }
      return;
    }
    const body = msg + "\n\n" + name + " <" + from + ">";
    location.href = "mailto:" + email + "?subject=" + encodeURIComponent("keystroke contact") + "&body=" + encodeURIComponent(body);
    note("Your email app should open with the message ready to send.");
  });
})();
