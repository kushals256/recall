/* The page above and below the sea: the working search, and what moves as you sink. */
(() => {
  const $ = (id) => document.getElementById(id);
  const sea = window.Sea, chats = window.CHATS, calm = matchMedia("(prefers-reduced-motion: reduce)");
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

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
    return out.length > 1 ? out : "";
  };
  const words = (t) => [...t.matchAll(/wi[- ]fi|[\p{L}\p{N}@_₹,]+/giu)].map((m) => {
    const w = m[0].toLowerCase().replace(/^wi[- ]fi$/, "wifi").replace(/^₹|,/g, "");
    return { at: m.index, end: m.index + m[0].length, w, s: sounds(w) };
  });
  const same = (a, b) => a.startsWith(b) || SAME.some((g) => g.includes(a) && g.includes(b));
  const docs = chats.map((c) => ({ text: words(c.text), rest: words([c.who, c.chat, c.label, c.value, c.also].filter(Boolean).join(" ")) }));

  function search(query) {
    const all = words(query), q = all.filter((t) => !SKIP.has(t.w)), want = q.length ? q : all;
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

  /* ---------- the field, and what it brings up ---------- */
  const q = $("q"), count = $("count"), caught = $("caught"), hero = $("hero");
  let shown = "", waiting = 0;

  function card(r, i) {
    const c = chats[r.id], el = document.createElement("div"), from = (c.who || "You") + (c.chat ? (c.who || / (trip|gang|ops|hunt)$/.test(c.chat) ? " in " : " to ") + c.chat : "");
    if (i === 0 && c.thing) {
      el.className = "up answer";
      el.innerHTML = `<img src="assets/${c.thing}.webp" alt="" width="82" height="82"><div><small>${esc(c.label)}</small><strong>${esc(c.value)}</strong><small>${esc(from)}, ${esc(c.when)}${c.inside ? ", inside " + c.inside : ""}</small></div>`;
    } else {
      el.className = "up bub" + (c.who ? "" : " me");
      el.innerHTML = `<small>${esc(from)}, ${esc(c.when)}</small>${marked(c.text, r.marks)}`;
    }
    return el;
  }

  // Where each one would like to hover: across from the middle, down, size. The best comes first.
  const SPOTS = [[0, 0.10, 1], [-1, 0.02, 0.94], [1, 0.12, 0.94], [-0.80, 0.53, 0.86], [0.78, 0.58, 0.86]];
  let up = [];                                     // the ones that are up now

  // With open water on both sides they surround the best one. Without it, whatever would cover
  // another moves below it, and what no longer fits stays under.
  function settle() {
    if (!up.length) return;
    const w = innerWidth, h = caught.clientHeight, put = [];
    const size = up.map((el, i) => [el.offsetWidth * SPOTS[i][2], el.offsetHeight * SPOTS[i][2]]);
    const wing = Math.max(0, ...size.slice(1, 3).map((b) => b[0])), beside = size[0][0] / 2 + 16 + wing / 2;
    const wide = beside + wing / 2 <= w / 2 - 14, reach = Math.max(Math.min(430, w * 0.31), wide ? beside : 0);
    up.forEach((el, i) => {
      const [sx, sy, s] = SPOTS[i], [W, H] = size[i], room = Math.max(0, w / 2 - 14 - W / 2);
      const x = w / 2 + Math.max(-room, Math.min(room, sx * reach));
      let y = wide ? Math.max(0, Math.min(sy * h, h - H - 4)) : 0, over;
      while ((over = put.find((o) => Math.abs(x - o.x) < (W + o.W) / 2 + 8 && y < o.y + o.H + 8 && y + H > o.y - 8))) y = over.y + over.H + 9;
      const fits = !i || y + H <= h;
      if (fits) put.push({ x, y, W, H });
      el.style.visibility = fits ? "" : "hidden";
      el.style.transform = `translate(${(x - el.offsetWidth / 2).toFixed(1)}px,${(y - (el.offsetHeight - H) / 2).toFixed(1)}px) scale(${s})`;
    });
  }

  function show(hits) {
    for (const old of [...caught.children]) {
      if (calm.matches) { old.remove(); continue; }
      old.style.pointerEvents = "none"; old.setAttribute("aria-hidden", "true");
      const here = getComputedStyle(old).transform.replace("none", "");
      old.animate([{}, { opacity: 0, transform: here + " translateY(60px) rotateX(50deg) scale(.7)" }], { duration: 260, easing: "ease-in", fill: "forwards" }).onfinish = () => old.remove();
    }
    up = hits.slice(0, SPOTS.length).map(card); caught.append(...up); settle();
    if (calm.matches || !sea) return;
    const box = caught.getBoundingClientRect(), seaTop = $("find").getBoundingClientRect().bottom;
    up.forEach((el, i) => {
      if (el.style.visibility) return;
      // It starts as one of the bubbles far out on the water.
      const rest = el.style.transform, r = el.getBoundingClientRect(), across = (r.left + r.width / 2) / innerWidth - 0.5;
      const d = 15 + i * 4, wx = across * 15 + (i % 2 ? -1.6 : 1.6), p = sea.project(wx, d), mini = (1.7 * p.scale) / el.offsetWidth;
      const from = `translate(${(p.x - el.offsetWidth / 2).toFixed(1)}px,${(Math.max(p.y, seaTop) - box.top - el.offsetHeight / 2).toFixed(1)}px) scale(${mini.toFixed(3)}) rotateX(58deg)`;
      setTimeout(() => sea.drop(wx, d, 0.32), 60 + i * 80);
      el.animate([{ transform: from, opacity: 0 }, { opacity: 1, offset: 0.22 }, { transform: rest, opacity: 1 }], { duration: 900, delay: 60 + i * 80, easing: "cubic-bezier(.17,1.18,.32,1)", fill: "backwards" });
    });
  }

  function run(text, now) {
    const t0 = performance.now(), hits = search(text), ms = performance.now() - t0;
    clearTimeout(waiting);
    if (sea) sea.light(hits.map((r) => r.id));
    count.textContent = !text.trim() ? "" : hits.length ? `${hits.length} found${innerWidth > 600 ? (ms < 1 ? " in under 1 ms" : ` in ${ms.toFixed(0)} ms`) : ""}` : "Nothing yet";
    const key = hits.slice(0, 5).map((r) => r.id + ":" + r.marks.map((m) => m.at)).join();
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
  $("find").addEventListener("submit", (e) => { e.preventDefault(); mine = true; splash(0.5); run(q.value, true); if (matchMedia("(pointer:coarse)").matches) q.blur(); });
  $("find").addEventListener("pointerdown", (e) => { if (e.target !== q && !e.target.closest("button")) { e.preventDefault(); q.focus(); } });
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

  /* ---------- sinking ---------- */
  const dock = $("dock"), when = $("when"), pane = $("pane"), print = $("print"), marks = [...print.querySelectorAll("mark")], things = [...$("things").children];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const floor = document.querySelector(".floor");
  let line = 800, total = 5000, docH = 6000;

  function measure() {
    docH = document.body.scrollHeight; line = hero.offsetTop + hero.offsetHeight; total = docH - line;
    document.documentElement.style.setProperty("--surface", line + "px");
    const low = $("find").offsetTop + $("find").offsetHeight;
    caught.style.setProperty("--catch", Math.max(150, line - low - (innerWidth < 720 ? 20 : 34)) + "px");
    const find = $("find"), column = document.querySelector(".wrap").offsetWidth / 2;
    // the sun sits in open sky, right of everything
    if (sea) sea.layout({ hz: Math.round(find.offsetTop + Math.min(find.offsetHeight, 70) * 0.8), line, total, column, sun: Math.min(innerWidth * 0.36, 620) });
    settle(); sink();
  }
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const through = (el, a, b) => { const r = el.getBoundingClientRect(); return clamp((innerHeight * a - r.top) / (innerHeight * (a - b) + r.height * 0)); };
  function sink() {
    const y = scrollY, deep = clamp((y + innerHeight * 0.5 - line) / (total - innerHeight * 0.5));
    dock.classList.toggle("on", y > line - innerHeight * 0.45 && floor.getBoundingClientRect().top > innerHeight * 0.45);
    const months = Math.round((2026 - 2019) * 12 + 9 - deep * 93), m = months + 2;           // December 2026 down to March 2019
    when.textContent = `${MONTHS[((m % 12) + 12) % 12]} ${2019 + Math.floor(m / 12)}`;
    if (calm.matches) { marks.forEach((k) => k.classList.add("on")); return; }
    pane.style.setProperty("--tilt", (1 - through(pane, 1.0, 0.28)).toFixed(3));
    const p = through(print, 0.92, -0.12); print.style.setProperty("--p", p.toFixed(3));
    for (const k of marks) k.classList.toggle("on", p > +k.dataset.at);
    things.forEach((t, i) => { const r = t.parentElement.getBoundingClientRect(); t.style.setProperty("--y", ((clamp((innerHeight - r.top) / (innerHeight + r.height)) - 0.5) * [-46, -110, -20, -84, -34, -120][i]).toFixed(1) + "px"); });
  }
  let queued = false;
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; sink(); }); } }, { passive: true });

  /* ---------- Ask: the answer is written once, when you reach it ---------- */
  const answer = $("answer"), refs = [...answer.querySelectorAll("button")];
  const point = (id) => { refs.forEach((b) => b.classList.toggle("on", b.dataset.src === id)); document.querySelectorAll(".sources .bub").forEach((b) => b.classList.toggle("on", b.id === id)); };
  refs.forEach((b) => { for (const ev of ["click", "pointerenter", "focus"]) b.addEventListener(ev, () => point(b.dataset.src)); });
  if (calm.matches) point("s1");
  else {
    for (const n of [...answer.childNodes]) if (n.nodeType === 3) {
      const f = document.createDocumentFragment();
      n.textContent.split(/(?<=\s)/).forEach((w) => { const sp = document.createElement("span"); sp.className = "w"; sp.textContent = w; f.append(sp); });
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
    try { if (sea) sea.start(); } catch (e) { console.warn("Recall: the sea couldn't be drawn,", e); document.documentElement.classList.add("no-sea"); }
    new ResizeObserver(measure).observe(document.body); addEventListener("resize", measure);
    setTimeout(() => { if (!mine && scrollY < innerHeight * 0.4) type("wifi pasword"); }, calm.matches ? 0 : 1500);
  });
})();
