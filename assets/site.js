/* The page above and below the sea: the working search, the dive, and what happens after Download. */
(() => {
  const $ = (id) => document.getElementById(id), all = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement, sea = window.Sea, chats = window.CHATS, calm = matchMedia("(prefers-reduced-motion: reduce)");
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const clamp = (v) => Math.max(0, Math.min(1, v));

  /* ---------- search: the app's own rules, in miniature ----------
     A word matches as typed (from its start), by how it sounds, or by a word that means the same. */
  const SAME = [["password", "pwd", "passwd", "passcode"], ["wifi", "wlan"], ["otp", "code"], ["address", "location", "addr"], ["call", "phone", "ring"]];
  const SKIP = new Set("what whats when where who which why how is are was were the a an my me i to for of in on at about did does do has have any tell can you please find send get it its this that with from and or".split(" "));
  const sounds = (w) => {
    if (/\d/.test(w)) return "";
    w = w.replace(/ph/g, "f").replace(/ck/g, "k").replace(/ee|ii/g, "i").replace(/oo|uu/g, "u").replace(/w/g, "v").replace(/z/g, "j").replace(/q/g, "k").replace(/x/g, "ks").replace(/[^a-z]/g, "");
    let out = "", prev = "";
    [...w].forEach((c, i) => {
      if ((c === "h" && i && !/[aeiou]/.test(w[i - 1])) || c === "a") return;
      if (c === "y" && i === w.length - 1) c = "i";
      if (c !== prev) out += prev = c;
    });
    return out.length > 2 ? out : "";                              // two letters sound like too much
  };
  const words = (t) => [...t.matchAll(/wi[- ]fi|[\p{L}\p{N}@_₹,]+/giu)].map((m) => {
    const w = m[0].toLowerCase().replace(/^wi[- ]fi$/, "wifi").replace(/^₹|,/g, "");
    return { at: m.index, end: m.index + m[0].length, w, s: sounds(w) };
  });
  const same = (a, b) => a.startsWith(b) || SAME.some((g) => g.includes(a) && g.includes(b));
  const docs = chats.map((c) => ({ text: words(c.text), rest: words([c.who, c.chat, c.label, c.value, c.also].filter(Boolean).join(" ")) }));

  function search(query) {
    const every = words(query), q = every.filter((t) => !SKIP.has(t.w)), want = q.length ? q : every;
    if (!want.length) return [];
    const hit = (t, k) => same(t.w, k.w) || (k.s && t.s === k.s);
    return docs.map((d, id) => {
      const marks = []; let score = chats[id].thing ? 0.7 : 0;
      for (const k of want) {
        const here = d.text.filter((t) => hit(t, k));
        if (here.length) { marks.push(...here); score += 1.2; } else if (d.rest.some((t) => hit(t, k))) score += 0.8; else return null;
      }
      return { id, marks, score: score - id * 0.002 };
    }).filter(Boolean).sort((a, b) => b.score - a.score);
  }
  function marked(text, marks) {
    let out = "", at = 0;
    for (const m of [...new Set(marks)].sort((a, b) => a.at - b.at)) { out += esc(text.slice(at, m.at)) + "<mark>" + esc(text.slice(m.at, m.end)) + "</mark>"; at = m.end; }
    return out + esc(text.slice(at));
  }
  const sender = (c) => (c.who || "You") + (c.chat ? (c.who || / (trip|gang|ops|hunt)$/.test(c.chat) ? " in " : " to ") + c.chat : "");

  /* ---------- the field, and what it brings up ---------- */
  const q = $("q"), count = $("count"), caught = $("caught"), hero = $("hero"), find = $("find");
  let shown = "", waiting = 0, up = [];

  function card(r, i) {
    const c = chats[r.id], el = document.createElement("div");
    if (i === 0 && c.thing) {
      el.className = "up answer";
      el.innerHTML = `<img src="assets/${c.thing}.webp" alt="" width="82" height="82"><div><small>${esc(c.label)}</small><strong>${esc(c.value)}</strong><small>${esc(sender(c))}, ${esc(c.when)}${c.inside ? ", inside " + c.inside : ""}</small></div>`;
    } else {
      el.className = "up bub" + (c.who ? "" : " me");
      el.innerHTML = `<small>${esc(sender(c))}, ${esc(c.when)}</small>${marked(c.text, r.marks)}`;
    }
    return el;
  }

  // The best one in the middle with the next two beside it, or, in a narrow window, one under the other.
  // The sea clears around them.
  function settle() {
    if (!up.length) return;
    const w = innerWidth, h = caught.clientHeight, gap = 18, W = up.map((e) => e.offsetWidth), H = up.map((e) => e.offsetHeight);
    const three = up.length === 3, wide = W.reduce((a, b) => a + b + gap, -gap), reach = three ? W[0] / 2 + gap + Math.max(W[1], W[2]) : wide / 2;
    const row = reach <= w / 2 - 26; let x = three ? w / 2 - W[0] / 2 - gap - W[1] : (w - wide) / 2, y = 0;
    for (const i of row && three ? [1, 0, 2] : up.keys()) {
      const el = up[i], left = row ? x : (w - W[i]) / 2, top = row ? Math.max(0, (h - H[i]) * 0.4) : y, fits = !i || top + H[i] <= h;
      x += W[i] + gap; if (fits) y = top + H[i] + 9;
      el.style.visibility = fits ? "" : "hidden"; el.style.transform = `translate(${left.toFixed(1)}px,${top.toFixed(1)}px)`;
    }
    const high = row ? Math.max(...H) : y - 9, mid = hero.offsetTop + hero.offsetHeight - h + (row ? (h - high) * 0.4 : 0) + high / 2;
    if (sea) sea.layout({ clear: [w / 2, mid, (row ? reach : W[0] / 2) + 120, high / 2 + 66] });
  }

  function show(hits) {
    for (const old of [...caught.children]) {
      if (calm.matches) { old.remove(); continue; }
      old.style.pointerEvents = "none"; old.setAttribute("aria-hidden", "true");
      const here = getComputedStyle(old).transform.replace("none", "");
      old.animate([{}, { opacity: 0, transform: here + " translateY(60px) rotateX(50deg) scale(.7)" }], { duration: 260, easing: "ease-in", fill: "forwards" }).onfinish = () => old.remove();
    }
    up = hits.slice(0, 3).map(card); caught.append(...up); settle();
    if (calm.matches || !sea) return;
    const box = caught.getBoundingClientRect(), seaTop = find.getBoundingClientRect().bottom;
    up.forEach((el, i) => {
      if (el.style.visibility) return;
      // It starts as one of the bubbles far out on the water.
      const rest = el.style.transform, r = el.getBoundingClientRect(), across = (r.left + r.width / 2) / innerWidth - 0.5;
      const d = 15 + i * 4, wx = across * 15 + (i % 2 ? -1.6 : 1.6), p = sea.project(wx, d), mini = (1.7 * p.scale) / el.offsetWidth;
      const start = `translate(${(p.x - el.offsetWidth / 2).toFixed(1)}px,${(Math.max(p.y, seaTop) - box.top - el.offsetHeight / 2).toFixed(1)}px) scale(${mini.toFixed(3)}) rotateX(58deg)`;
      setTimeout(() => sea.drop(wx, d, 0.32), 60 + i * 80);
      el.animate([{ transform: start, opacity: 0 }, { opacity: 1, offset: 0.22 }, { transform: rest, opacity: 1 }], { duration: 900, delay: 60 + i * 80, easing: "cubic-bezier(.17,1.18,.32,1)", fill: "backwards" });
    });
  }

  function run(text, now) {
    const hits = search(text); clearTimeout(waiting);
    if (sea) sea.light(hits.map((r) => r.id));
    count.textContent = !text.trim() ? "" : hits.length ? `${hits.length} found` : "Nothing yet";
    const key = hits.slice(0, 3).map((r) => r.id + ":" + r.marks.map((m) => m.at)).join();
    const put = () => {
      if (key === shown && key) return; shown = key;
      if (hits.length || !text.trim()) return show(hits);
      up = []; caught.innerHTML = `<div class="up none">Not in these ${chats.length} sample messages. Recall would look through all of yours.</div>`;
    };
    now ? put() : (waiting = setTimeout(put, 170));
  }

  let mine = false;                                // has the visitor taken over?
  const splash = (amp) => sea && sea.drop((Math.random() - 0.5) * 2.4, 9 + Math.random() * 2, amp);
  q.addEventListener("input", () => { mine = true; splash(0.2); run(q.value); });
  q.addEventListener("focus", () => { if (!mine) { mine = true; q.select(); } });
  find.addEventListener("submit", (e) => { e.preventDefault(); mine = true; splash(0.5); run(q.value, true); if (matchMedia("(pointer:coarse)").matches) q.blur(); });
  find.addEventListener("pointerdown", (e) => { if (e.target !== q && !e.target.closest("button")) { e.preventDefault(); q.focus(); } });
  $("tries").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; mine = true; type(b.textContent.trim(), true); });
  hero.addEventListener("pointerdown", (e) => { if (sea && !e.target.closest("a,button,input,form")) sea.dropAt(e.clientX, e.clientY, 0.55); });

  let typing = 0;
  function type(text, own) {
    const turn = ++typing; let i = 0;
    if (calm.matches) { q.value = text; return run(text, true); }
    q.value = ""; const step = () => {
      if (turn !== typing || (mine && !own)) return;
      q.value = text.slice(0, ++i); splash(0.17);
      if (i < text.length) { if (text[i - 1] === " ") run(q.value); setTimeout(step, own ? 34 : 62 + Math.random() * 60); } else run(text, own);
    };
    step();
  }
  q.addEventListener("keydown", () => typing++);

  /* ---------- a word at the bottom of the screen ---------- */
  const toast = $("toast"); let hush = 0;
  function say(text) { toast.textContent = text; toast.classList.add("on"); clearTimeout(hush); hush = setTimeout(() => toast.classList.remove("on"), 2600); }
  const copy = (text, done) => (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => say(done), () => say("Your browser didn’t allow copying"));
  const closesOutside = (box) => box.addEventListener("pointerdown", (e) => {
    const r = box.getBoundingClientRect();
    if (e.target === box && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) box.close();
  });

  /* ---------- quick search: the same two keys as the app, working here ---------- */
  const palette = $("palette"), pq = $("pq"), list = $("phits"), label = $("plabel"), keys = $("keys");
  const recent = chats.flatMap((c, id) => (c.thing ? [{ id, marks: [] }] : [])).slice(0, 4);
  const masked = (c) => (/password/i.test(c.label) ? c.value.slice(0, 2) + "••••••••" : c.value);
  let picks = [], pick = 0;
  function fill() {
    const text = pq.value.trim(); picks = text ? search(text).slice(0, 5) : recent;
    label.textContent = text ? (picks.length ? "" : `Nothing in these ${chats.length} sample messages.`) : "Recent in your Vault"; label.hidden = !label.textContent;
    list.innerHTML = picks.map((r, i) => {
      const c = chats[r.id]; r.lifts = c.thing && (!text || !i);
      return `<li role="option" id="p${i}">` + (r.lifts
        ? `<img src="assets/${c.thing}.webp" alt="" width="46" height="46"><div><small>${esc(c.label)}, from ${esc(sender(c).replace(/^Your/, "your"))}</small><strong>${esc(masked(c))}</strong></div>`
        : `<div><small>${esc(sender(c))}, ${esc(c.when)}</small><p>${marked(c.text, r.marks)}</p></div>`) + "<em>Copy</em></li>";
    }).join("");
    choose(0);
  }
  function choose(i) {
    pick = Math.max(0, Math.min(picks.length - 1, i));
    [...list.children].forEach((li, n) => li.setAttribute("aria-selected", n === pick));
    if (picks.length) { pq.setAttribute("aria-activedescendant", "p" + pick); list.children[pick].scrollIntoView({ block: "nearest" }); } else pq.removeAttribute("aria-activedescendant");
  }
  function take() {
    const r = picks[pick]; if (!r) return; const c = chats[r.id]; palette.close();
    copy(r.lifts ? c.value : c.text, r.lifts ? `Copied ${c.value}` : "Copied the message");
  }
  function openQuick() {
    keys.classList.add("down");
    setTimeout(() => { keys.classList.remove("down"); if (document.querySelector("dialog[open]")) return; pq.value = ""; fill(); palette.showModal(); pq.focus(); }, 130);
  }
  addEventListener("keydown", (e) => { if (e.altKey && e.code === "Space" && !e.metaKey && !e.ctrlKey && !e.repeat) { e.preventDefault(); palette.open ? palette.close() : openQuick(); } });
  keys.addEventListener("click", openQuick);
  pq.addEventListener("input", fill);
  pq.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); choose(pick + 1); } else if (e.key === "ArrowUp") { e.preventDefault(); choose(pick - 1); } else if (e.key === "Enter") { e.preventDefault(); take(); }
  });
  list.addEventListener("pointermove", (e) => { const li = e.target.closest("li"); if (li && +li.id.slice(1) !== pick) choose(+li.id.slice(1)); });
  list.addEventListener("click", (e) => { const li = e.target.closest("li"); if (li) { choose(+li.id.slice(1)); take(); } });
  closesOutside(palette);
  if (matchMedia("(hover:none)").matches) keys.querySelector(".tap").textContent = "Tap to try it here.";

  /* ---------- the bar, twice: the dry one leaves with the sky, and the wet one comes up with the water ---------- */
  const dry = $("bar"), wet = dry.cloneNode(true); wet.removeAttribute("id"); wet.classList.add("wet"); dry.after(wet);
  const when = wet.querySelector(".when"), stops = all("[data-stop]"), rail = document.createElement("nav");
  rail.className = "rail"; rail.setAttribute("aria-label", "Sections");
  rail.innerHTML = stops.map((s) => `<a href="#${s.id}"><span>${s.dataset.stop}</span></a>`).join("") + "<i></i>"; wet.after(rail);

  /* ---------- after Download: the steps, right when they're needed. Anywhere but a Mac: a way to send it to one ---------- */
  const agent = navigator.userAgent, onMac = /Mac/.test(navigator.platform || agent) && !/iPhone|iPad|Mobile/.test(agent) && !(navigator.maxTouchPoints > 1);
  const sheet = $("sheet"), steps = $("steps").cloneNode(true); steps.removeAttribute("id"); sheet.append(steps, document.querySelector("#install .fine").cloneNode(true));
  sheet.querySelector(".shut").addEventListener("click", () => sheet.close()); closesOutside(sheet);
  async function send() {
    const url = location.origin + location.pathname;
    if (navigator.share) { try { return await navigator.share({ title: "Recall for Mac", url }); } catch (e) { if (e.name === "AbortError") return; } }
    copy(url, "Link copied. Open it on your Mac");
  }
  for (const a of all("[data-get]")) {
    if (!onMac) a.textContent = a.dataset.get === "short" ? "Send to Mac" : "Send it to my Mac";
    a.addEventListener("click", (e) => { if (!onMac) { e.preventDefault(); send(); } else if (!e.metaKey && !e.ctrlKey && !e.shiftKey) setTimeout(() => sheet.open || sheet.showModal(), 300); });
  }

  /* ---------- the app on show: one part at a time, in the screenshot's own pixels (2200 x 1320) ---------- */
  const tour = $("search"), frame = $("frame"), inside = frame.querySelector(".in"), spot = frame.querySelector(".spot"), points = [...$("points").children];
  const PARTS = [
    { see: [100, 0, 1420, 700], slim: [112, 0, 800, 800], spot: [124, 186, 1376, 192] },
    { see: [100, 380, 1420, 700], slim: [112, 380, 800, 800], spot: [112, 674, 1398, 130] },
    { see: [1000, 60, 1200, 1000], slim: [1500, 300, 700, 700], spot: [1540, 486, 650, 474] },
  ];
  let step = -1;
  function look(i) {
    step = i; frame.classList.toggle("near", i >= 0); points.forEach((li, n) => li.classList.toggle("on", n === Math.max(i, 0)));
    if (i < 0) { inside.style.transform = ""; return; }
    const { see, slim, spot: s } = PARTS[i], w = frame.clientWidth, h = frame.clientHeight, base = inside.offsetWidth / 2200, r = w < 600 ? slim : see;
    const scale = Math.max(w / 2200, h / 1320, Math.min(w / r[2], h / r[3], Math.max(base, 1.4 / (devicePixelRatio || 1))));      // never so close that it blurs
    const slide = (size, full, mid) => Math.min(0, Math.max(size - full * scale, size / 2 - mid * scale));
    inside.style.transform = `translate(${slide(w, 2200, r[0] + r[2] / 2).toFixed(1)}px,${slide(h, 1320, r[1] + r[3] / 2).toFixed(1)}px) scale(${(scale / base).toFixed(4)})`;
    Object.assign(spot.style, { left: s[0] / 22 + "%", top: s[1] / 13.2 + "%", width: s[2] / 22 + "%", height: s[3] / 13.2 + "%" });
  }
  points.forEach((li, i) => li.querySelector("button").addEventListener("click", () => {
    if (root.classList.contains("flat")) return look(i);
    const r = tour.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + (r.height - innerHeight) * (0.17 + i * 0.33) });
  }));

  /* ---------- sinking ---------- */
  const column = document.querySelector("#install .in"), print = $("print"), marks = all("mark", print), said = all("[data-words]");
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const tint = document.querySelector("meta[name=theme-color]");
  let line = 740, total = 5000, barH = 68, month = "", under = false;
  const depth = (y) => clamp((y + innerHeight * 0.5 - line) / (total - innerHeight * 0.5));

  function measure() {
    const w = innerWidth, h = innerHeight; barH = dry.offsetHeight;
    root.classList.toggle("flat", calm.matches || h < 560);
    line = hero.offsetTop + hero.offsetHeight; total = document.body.scrollHeight - line; root.style.setProperty("--surface", line + "px");
    caught.style.setProperty("--catch", Math.max(140, line - find.offsetTop - find.offsetHeight - (w < 720 ? 20 : 26)) + "px");
    stops.forEach((s, i) => (rail.children[i].style.top = depth(s.offsetTop) * 100 + "%"));
    if (sea) {
      const box = (el) => { const r = el.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY, r.width / 2 + 26]; };
      const zones = said.map((el) => { const z = box(el); return el.dataset.words === "all" ? [z[0] - 60, z[1] + 60, 1e5] : z; }), t = box(tour), half = Math.max(frame.offsetWidth, $("points").offsetWidth) / 2;
      sea.layout({ hz: Math.round(find.offsetTop + 30), line, total, column: column.offsetWidth / 2, edge: rail.offsetWidth ? 48 : 12, sun: Math.min(w * (w < 620 ? 0.5 : w < 960 ? 0.46 : 0.36), 620) });
      sea.keepClear([[t[0] + 90, t[1] - 60, half + 26], ...zones]);
    }
    settle(); if (step >= 0) look(step); sink();
  }
  const through = (el, a, b) => clamp((innerHeight * a - el.getBoundingClientRect().top) / (innerHeight * (a - b)));
  function sink() {
    const y = scrollY, h = innerHeight, L = line - y, deep = depth(y);
    // the bar rises out of the water, exactly at the waterline
    wet.style.clipPath = L > 0 ? `inset(${Math.min(barH, L)}px 0 0)` : ""; wet.style.visibility = L < barH ? "" : "hidden"; dry.style.visibility = L > 0 ? "" : "hidden";
    const m = Math.round(95 - deep * 93), now = `${MONTHS[m % 12]} ${2019 + Math.floor(m / 12)}`;                                 // December 2026 down to March 2019
    if (now !== month) when.textContent = month = now;
    if ((L < barH) !== under) { under = !under; tint.content = under ? "#13211c" : "#a9cfe6"; }
    rail.classList.toggle("on", L < h * 0.45); rail.lastChild.style.top = deep * 100 + "%";
    if (root.classList.contains("flat")) { if (step < 0) points.forEach((li) => li.classList.add("on")); }
    else {
      const r = tour.getBoundingClientRect(), p = -r.top / (r.height - h), i = r.top > h * 0.12 ? -1 : p < 0.34 ? 0 : p < 0.67 ? 1 : 2;
      if (i !== step) look(i);
      frame.style.setProperty("--tilt", clamp(r.top / (h * 0.8)).toFixed(3));
    }
    if (calm.matches) return marks.forEach((k) => k.classList.add("on"));
    const p = through(print, 0.92, -0.12); print.style.setProperty("--p", p.toFixed(3));
    for (const k of marks) k.classList.toggle("on", p > +k.dataset.at);
  }
  let queued = false;
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; sink(); }); } }, { passive: true });

  /* ---------- Ask: the answer is written once, when you reach it ---------- */
  const answer = $("answer"), refs = all("button", answer);
  const point = (id) => { refs.forEach((b) => b.classList.toggle("on", b.dataset.src === id)); all(".sources .bub").forEach((b) => b.classList.toggle("on", b.id === id)); };
  refs.forEach((b) => { for (const ev of ["click", "pointerenter", "focus"]) b.addEventListener(ev, () => point(b.dataset.src)); });
  if (calm.matches) point("s1");
  else {
    for (const n of [...answer.childNodes]) if (n.nodeType === 3) {
      const f = document.createDocumentFragment();
      n.textContent.match(/\S+\s*|\s+/g).forEach((w) => { const sp = document.createElement("span"); sp.className = "w"; sp.textContent = w; f.append(sp); });
      n.replaceWith(f);
    }
    answer.classList.add("wait");
    const parts = [...answer.children]; parts.forEach((p, i) => (p.style.transitionDelay = i * 55 + "ms"));
    new IntersectionObserver((es, o) => {
      if (!es.some((e) => e.isIntersecting)) return; o.disconnect(); answer.classList.remove("wait");
      setTimeout(() => { parts.forEach((p) => (p.style.transitionDelay = "")); point("s1"); }, parts.length * 55 + 350);
    }, { rootMargin: "0px 0px -26% 0px" }).observe(answer);
  }

  /* ---------- start ---------- */
  const fonts = document.fonts ? Promise.all([document.fonts.load('500 44px "Instrument Sans"'), document.fonts.load('300 80px "Fraunces"')]).catch(() => {}) : Promise.resolve();
  fonts.then(() => {
    measure();
    try { if (sea) { sea.start(); requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("no-sea"))); } }
    catch (e) { console.warn("Recall: the sea couldn't be drawn,", e); }
    new ResizeObserver(measure).observe(document.body); addEventListener("resize", measure); calm.addEventListener("change", measure);
    setTimeout(() => { if (!mine && scrollY < innerHeight * 0.4) type("wifi pasword"); }, calm.matches ? 0 : 1500);
  });
})();
