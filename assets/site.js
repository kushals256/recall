/* The page above and below the sea: the working search, the dive, and what happens after Download. */
(() => {
  const $ = (id) => document.getElementById(id), all = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement, sea = window.Sea, chats = window.CHATS, calm = matchMedia("(prefers-reduced-motion: reduce)");

  // Keep real links for bookmarks and new tabs, but don't add a history entry per stop.
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest('a[href^="#"]');
    const target = link && $(link.hash.slice(1));
    if (!target) return;
    e.preventDefault();
    if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start" });
  });

  // Let the browser land on an old section link before cleaning up the address.
  function clearSectionHash() {
    if (location.hash && $(location.hash.slice(1))) {
      history.replaceState(history.state, "", location.pathname + location.search);
    }
  }
  addEventListener("pageshow", clearSectionHash);
  addEventListener("hashchange", clearSectionHash);

  if (!chats) return;
  root.classList.add("js");
  if (!sea) root.classList.add("still");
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
  let shown = "", up = [];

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
    const w = caught.clientWidth, h = caught.clientHeight, gap = 18, W = up.map((e) => e.offsetWidth), H = up.map((e) => e.offsetHeight);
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
      if (calm.matches || old.hasAttribute("aria-hidden") || root.classList.contains("paused")) { old.remove(); continue; }
      old.style.pointerEvents = "none"; old.setAttribute("aria-hidden", "true");
      const here = getComputedStyle(old).transform.replace("none", "");
      old.animate([{}, { opacity: 0, transform: here + " translateY(60px) rotateX(50deg) scale(.7)" }], { duration: 140, easing: "ease-in", fill: "forwards" }).onfinish = () => old.remove();
    }
    up = hits.slice(0, 3).map(card); caught.append(...up); settle();
    if (calm.matches || !sea || root.classList.contains("paused")) return;
    const box = caught.getBoundingClientRect(), seaTop = find.getBoundingClientRect().bottom;
    up.forEach((el, i) => {
      if (el.style.visibility) return;
      // It starts as one of the bubbles far out on the water.
      const rest = el.style.transform, r = el.getBoundingClientRect(), across = (r.left + r.width / 2) / innerWidth - 0.5;
      const d = 15 + i * 4, wx = across * 15 + (i % 2 ? -1.6 : 1.6), p = sea.project(wx, d), mini = (1.7 * p.scale) / el.offsetWidth;
      const start = `translate(${(p.x - el.offsetWidth / 2).toFixed(1)}px,${(Math.max(p.y, seaTop) - box.top - el.offsetHeight / 2).toFixed(1)}px) scale(${mini.toFixed(3)}) rotateX(58deg)`;
      setTimeout(() => sea.drop(wx, d, 0.32), 60 + i * 80);
      el.animate([{ transform: start, opacity: 0 }, { opacity: 1, offset: 0.22 }, { transform: rest, opacity: 1 }], { duration: 480, delay: i * 35, easing: "cubic-bezier(.17,1.18,.32,1)", fill: "backwards" });
    });
  }

  const clear = $("clear");
  function run() {
    const text = q.value.trim();
    const hits = search(text);
    clear.hidden = !q.value;
    $("shortcut").hidden = !!q.value;
    if (sea) sea.light(hits.map(r => r.id));
    count.textContent = !text ? "" : hits.length ? hits.length + " found" : "No matches";
    const key = hits.slice(0, 3).map(r => r.id + ":" + r.marks.map(m => m.at)).join();
    if (key && key === shown) return;
    shown = key;
    if (hits.length || !text) return show(hits);
    up = [];
    caught.innerHTML = '<div class="up none">No match in the sample chats. Try “Goa flight” or “wifi”.</div>';
  }

  function sample(text) {
    q.value = text;
    if (sea) sea.drop(0, 9, .4);
    run();
  }
  q.addEventListener("input", run);
  clear.addEventListener("click", () => { sample(""); q.focus(); });
  q.addEventListener("keydown", e => { if (e.key === "Escape") sample(""); });
  find.addEventListener("submit", e => {
    e.preventDefault();
    run();
    if (matchMedia("(pointer:coarse)").matches) q.blur();
  });
  find.addEventListener("pointerdown", e => {
    if (e.target !== q && !e.target.closest("button")) { e.preventDefault(); q.focus(); }
  });
  $("tries").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (b) sample(b.textContent.trim());
  });
  hero.addEventListener("pointerdown", e => {
    if (sea && !e.target.closest("a,button,input,form")) sea.dropAt(e.clientX, e.clientY, .55);
  });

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
    if (picks.length) { pq.setAttribute("aria-activedescendant", "p" + pick); list.children[pick].scrollIntoView({ block: "nearest", behavior: "instant" }); } else pq.removeAttribute("aria-activedescendant");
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
  $("shortcut").addEventListener("click", openQuick);
  pq.addEventListener("input", fill);
  pq.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); choose(pick + 1); } else if (e.key === "ArrowUp") { e.preventDefault(); choose(pick - 1); } else if (e.key === "Enter") { e.preventDefault(); take(); }
  });
  list.addEventListener("pointermove", (e) => { const li = e.target.closest("li"); if (li && +li.id.slice(1) !== pick) choose(+li.id.slice(1)); });
  list.addEventListener("click", (e) => { const li = e.target.closest("li"); if (li) { choose(+li.id.slice(1)); take(); } });
  closesOutside(palette);
  if (matchMedia("(hover:none)").matches) keys.querySelector(".tap").textContent = "Tap to try it here.";

  /* The header changes at the waterline. The depth scale links to each stop. */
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
    a.addEventListener("click", (e) => { if (!onMac) { e.preventDefault(); send(); } else if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !sheet.open) sheet.showModal(); });
  }

  /* The camera reads the marked rectangles in the original screenshots' pixel coordinates.
     Scrolling only reveals the first detail. After that the visitor directs every move. */
  const tour = $("app"), views = all(".view"), tabs = all(".tabs button");
  let active = views[0], detail = null, explored = false;
  function focusDetail(button) {
    detail = button;
    const frame = active.querySelector(".frame"), inside = frame.querySelector(".inside");
    const spot = frame.querySelector(".spot");
    frame.classList.toggle("near", !!button);
    active.querySelector(".reset").hidden = !button;
    for (const b of all("[data-box]", active)) b.setAttribute("aria-pressed", b === button);
    if (!button) { inside.style.transform = ""; return; }
    const width = frame.clientWidth, height = frame.clientHeight;
    const small = width < 550;
    const [x,y,w,h] = ((small && button.dataset.small) || button.dataset.box).split(" ").map(Number);
    const zoom = Math.max(1, Math.min(small ? 3 : 1.85, 2320 / (w+88), 1504 / (h+80)));
    const place = (mid, size) => Math.min(0, Math.max(1-zoom, .5 - mid/size*zoom));
    const left = place(x+w/2,2320)*width, top = place(y+h/2,1504)*height;
    inside.style.transform = "translate("+left+"px,"+top+"px) scale("+zoom+")";
    Object.assign(spot.style, {left:x/23.2+"%",top:y/15.04+"%",width:w/23.2+"%",height:h/15.04+"%"});
  }
  function selectView(i) {
    if (active !== views[i]) focusDetail(null);
    active = views[i];
    views.forEach((v,n) => { v.hidden = n !== i; tabs[n].setAttribute("aria-pressed", n === i); });
    focusDetail(null);
  }
  for (const b of all("[data-box]")) b.disabled = false;
  selectView(0);
  tabs.forEach((b,i) => b.addEventListener("click", () => { explored = true; selectView(i); }));
  tour.addEventListener("click", e => {
    const b = e.target.closest("[data-box]");
    if (b || e.target.closest(".frame")) {
      explored = true;
      focusDetail(b ? (detail === b ? null : b) : detail ? null : active.querySelector("[data-box]"));
    }
  });
  new IntersectionObserver(([entry],obs) => {
    if (entry.intersectionRatio < .68) return;
    obs.disconnect();
    if (!explored && !calm.matches) focusDetail(active.querySelector("[data-box]"));
    for (const img of all(".frame img")) img.loading = "eager";
  }, {threshold:.68}).observe(tour);
  const motion = $("motion");
  motion.addEventListener("click", () => {
    const paused = root.classList.toggle("paused");
    motion.title = paused ? "Play waves" : "Pause waves";
    motion.setAttribute("aria-label", motion.title);
    sea.refresh();
  });

  /* ---------- sinking ---------- */
  const column = document.querySelector("#install .in"), print = $("print"), marks = all("mark", print), said = all("[data-words]");
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const tint = document.querySelector("meta[name=theme-color]");
  let line = 740, total = 5000, barH = 68, month = "", under = false;
  const depth = (y) => clamp((y + innerHeight * 0.5 - line) / (total - innerHeight * 0.5));

  function measure() {
    const w = hero.clientWidth; barH = dry.offsetHeight;
    motion.hidden = !sea || calm.matches;
    line = hero.offsetTop + hero.offsetHeight; total = document.body.scrollHeight - line; root.style.setProperty("--surface", line + "px");
    caught.style.top = find.offsetTop + find.offsetHeight + 18 + "px";
    caught.style.setProperty("--catch", Math.max(100, line - find.offsetTop - find.offsetHeight - 48) + "px");
    stops.forEach((s, i) => (rail.children[i].style.top = depth(s.offsetTop) * 100 + "%"));
    if (sea) {
      const box = (el) => { const r = el.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY, r.width / 2 + 26]; };
      const zones = said.map((el) => { const z = box(el); return el.dataset.words === "all" ? [z[0] - 60, z[1] + 60, 1e5] : z; }), t = box(tour), half = active.offsetWidth / 2;
      sea.layout({ hz: Math.round(find.offsetTop + 30), line, total, barH, column: column.offsetWidth / 2, edge: rail.offsetWidth ? 48 : 12, sun: Math.min(w * (w <= 620 ? 0.36 : w <= 960 ? 0.425 : 0.36), 620) });
      sea.keepClear([[t[0] + 90, t[1] - 60, half + 26], ...zones]);
    }
    settle(); if (detail) focusDetail(detail); sink();
  }
  const through = (el, a, b) => clamp((innerHeight * a - el.getBoundingClientRect().top) / (innerHeight * (a - b)));
  function sink() {
    const y = scrollY, h = innerHeight, L = line - y, deep = depth(y);
    // the bar rises out of the water, exactly at the waterline
    wet.style.visibility = L <= barH + 2 ? "" : "hidden";
    dry.style.visibility = L > barH + 2 ? "" : "hidden";
    const m = Math.round(95 - deep * 93), now = `${MONTHS[m % 12]} ${2019 + Math.floor(m / 12)}`;                                 // December 2026 down to March 2019
    if (now !== month) when.textContent = month = now;
    if ((L <= barH + 2) !== under) { under = !under; tint.content = under ? "#13211c" : "#a9cfe6"; }
    rail.classList.toggle("on", L < h * 0.45); rail.lastChild.style.top = deep * 100 + "%";
    if (sea) sea.refresh();
    if (calm.matches) return marks.forEach((k) => k.classList.add("on"));
    const p = through(print, 0.92, -0.12); print.style.setProperty("--p", p.toFixed(3));
    for (const k of marks) k.classList.toggle("on", p > +k.dataset.at);
  }
  let queued = false;
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; sink(); }); } }, { passive: true });

  /* Ask citations highlight their sample message. */
  const answer = $("answer"), refs = all("button", answer);
  const point = (id) => { refs.forEach((b) => b.classList.toggle("on", b.dataset.src === id)); all(".sources .bub").forEach((b) => b.classList.toggle("on", b.id === id)); };
  refs.forEach((b) => { for (const ev of ["click", "pointerenter", "focus"]) b.addEventListener(ev, () => point(b.dataset.src)); });
  point("s1");

  /* ---------- start ---------- */
  measure();
  new ResizeObserver(measure).observe(document.body);
  addEventListener("resize", measure);
  calm.addEventListener("change", measure);
  if (sea) document.fonts.load('500 44px "Instrument Sans"').catch(() => {}).then(() => {
    try { measure(); sea.start(); }
    catch (e) { root.classList.add("still"); motion.hidden = true; console.warn("Using the still sea.", e); }
  });
})();
