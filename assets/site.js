/* The page above the sea: what the shoal does as you scroll, the app's four screens, the bar, and what happens after Download. */
(() => {
  const $ = (id) => document.getElementById(id), all = (s, el = document) => [...el.querySelectorAll(s)], clamp = (v) => Math.max(0, Math.min(1, v));
  const root = document.documentElement, sea = window.Sea, hero = $("hero"), stage = $("stage"), dive = $("app"), win = $("window"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  if (!sea) root.classList.remove("deep");                       // no sea to dive into: the same words, as an ordinary page

  /* ---------- the four parts: the page's place decides which is open, and clicking a name goes to its place ---------- */
  const parts = [...$("parts").children]; let open = 0, pin = 0, step = 500;
  function turnTo(i) {
    if (!sea || i === open) return; open = i;
    parts.forEach((p, n) => { p.classList.toggle("on", n === i); p.querySelector("button").setAttribute("aria-expanded", n === i); });
  }
  if (sea) parts.forEach((p, i) => {
    const h = p.firstElementChild, b = document.createElement("button"); b.type = "button"; b.append(...h.childNodes); b.setAttribute("aria-expanded", !i); h.append(b);
    b.addEventListener("click", () => scrollTo({ top: pin + (i + 0.55) * step, behavior: calm.matches ? "instant" : "smooth" }));
  });

  /* ---------- the app: pick a screen above it, or click the icons down its own side ---------- */
  const shots = all("img", win), tabs = [...$("tabs").children], hot = document.createElement("div");
  function show(i) { shots.forEach((s, n) => s.classList.toggle("on", n === i)); tabs.forEach((t, n) => t.setAttribute("aria-pressed", n === i)); }
  hot.className = "hot"; hot.setAttribute("aria-hidden", "true"); hot.innerHTML = shots.map(() => '<button type="button" tabindex="-1"></button>').join(""); win.append(hot);
  [...hot.children].forEach((b, i) => b.addEventListener("click", () => show(i))); tabs.forEach((t, i) => t.addEventListener("click", () => show(i)));

  /* ---------- a word at the bottom of the screen ---------- */
  const toast = $("toast"); let hush = 0;
  function say(text) { toast.textContent = text; toast.classList.add("on"); clearTimeout(hush); hush = setTimeout(() => toast.classList.remove("on"), 2600); }

  /* ---------- the bar, twice: the dry one leaves with the sky, and the wet one comes up with the water ---------- */
  const dry = $("bar"), wet = dry.cloneNode(true); wet.removeAttribute("id"); wet.classList.add("wet"); dry.after(wet);
  const when = wet.querySelector(".when");

  /* ---------- after Download: the steps, right when they're needed. Anywhere but a Mac: a way to send it to one ---------- */
  const agent = navigator.userAgent, onMac = /Mac/.test(navigator.platform || agent) && !/iPhone|iPad|Mobile/.test(agent) && !(navigator.maxTouchPoints > 1);
  const sheet = $("sheet"), steps = $("steps"), copy = steps.cloneNode(true); copy.removeAttribute("id"); sheet.append(copy, document.querySelector("#install .fine").cloneNode(true));
  sheet.querySelector(".shut").addEventListener("click", () => sheet.close());
  sheet.addEventListener("pointerdown", (e) => {
    const r = sheet.getBoundingClientRect();
    if (e.target === sheet && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) sheet.close();
  });
  sheet.addEventListener("close", () => copy.classList.remove("play"));
  async function send() {
    const url = location.origin + location.pathname;
    if (navigator.share) { try { return await navigator.share({ title: "Recall for Mac", url }); } catch (e) { if (e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(url); say("Link copied. Open it on your Mac"); } catch { say("Your browser didn’t allow copying"); }
  }
  for (const a of all("[data-get]")) {
    if (!onMac) a.textContent = a.dataset.get === "short" ? "Send to Mac" : "Send it to my Mac";
    a.addEventListener("click", (e) => {
      if (!onMac) { e.preventDefault(); send(); } else if (!e.metaKey && !e.ctrlKey && !e.shiftKey) setTimeout(() => { if (!sheet.open) { sheet.showModal(); copy.classList.add("play"); } }, 300);
    });
  }
  // The pictures act the steps out when you get to them
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { steps.classList.add("play"); io.disconnect(); } }, { threshold: 0.45 }).observe(steps);

  /* ---------- sinking ---------- */
  const today = new Date(), years = (today.getFullYear() - 2019) * 12 + today.getMonth() - 2;        // in months, from this one back to March 2019
  const tint = document.querySelector("meta[name=theme-color]"), smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  let line = 540, total = 4000, barH = 64, month = -1, under = false, W = 0, H = 0, end = 4000, frame = [0, 0, 1, 1], text = [0, 0, 1, 1], fig = [0, 0, 1, 1], first = [0, 0, 1, 1], clear = [0, 0, 1, 1], columns = [];
  function measure() {
    const get = hero.querySelector(".get"), foot = get.offsetTop + get.offsetHeight, place = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height]; };
    W = document.documentElement.clientWidth; H = root.classList.contains("deep") ? stage.offsetHeight : innerHeight; barH = dry.offsetHeight;
    line = hero.offsetTop + hero.offsetHeight; total = document.body.scrollHeight - line; end = document.documentElement.scrollHeight - innerHeight; root.style.setProperty("--surface", line + "px");
    pin = place(dive)[1]; step = Math.max(1, (dive.offsetHeight - H) / 4); frame = place(win); const at = $("parts").getBoundingClientRect(); text = [at.left, at.top - stage.getBoundingClientRect().top, at.width, at.height];
    fig = place($("fig")); first = place($("first")); const lines = all("#first > *").map(place), box = (...r) => [Math.min(...r.map((v) => v[0])), Math.min(...r.map((v) => v[1])), Math.max(...r.map((v) => v[0] + v[2])), Math.max(...r.map((v) => v[1] + v[3]))];
    clear = [Math.min(...lines.map((r) => r[0])) - 16, first[1], Math.max(...lines.map((r) => r[0] + r[2])) + 16, first[1] + first[3] - parseFloat(getComputedStyle($("first")).paddingBottom) + 14];
    const [head, keeps, leaves] = [".head", ".keeps", ".leaves"].map((c) => place(document.querySelector(".where " + c))), stacked = fig[0] < head[0] + 40;      // where the shoal keeps clear of the words
    columns = [stacked ? [box(head), box(keeps)] : [box(head, keeps), box(leaves)], [box(place($("install"))), [clear[0], lines[0][1] - 10, clear[2], clear[3]]]];
    // The sun stands in open sky when there's room for it beside the words. When there isn't, it's still coming up out of the sea, below them
    const f = Math.max($("sea").clientHeight, 620) * 1.05, r = f * 0.0475, sun = Math.min(W * (W < 620 ? 0.30 : 0.33), 600), range = document.createRange();
    let hz = foot + Math.max(16, (line - foot) * 0.13), up = f * 0.098;
    const written = [...hero.children].flatMap((el) => { range.selectNodeContents(el); return [...range.getClientRects()]; }), off = (v, a, b) => Math.max(a - v, 0, v - b);
    if (written.some((b) => Math.hypot(off(W / 2 + sun, b.left, b.right), off(hz - up, b.top + scrollY, b.bottom + scrollY)) < r + 14)) { hz = foot + r * 1.12 + 4; up = hz - foot - r - 5; }
    hz = Math.round(hz); root.style.setProperty("--horizon", hz + "px");
    if (sea) sea.layout({ clear, pose, seen, hz, line, total, sun, up });
    sink();
  }
  const words = (y) => smooth(((y - pin) / step - 0.10) / 0.22);
  /** Which shape the messages are in at this place on the page (0 the whale, 1 to 4 the parts, 5 the app's window, 6 the Mac, 7 the whale again), and where on the screen each shape goes. */
  function pose(y) {
    const p = (y - pin) / step, L = line - y, over = Math.max(0, y - pin - 4 * step), small = W <= 900;
    const x = small ? W / 2 : W * 0.69, cy = (small ? barH + (H - barH) * 0.27 : barH + (H - barH) * 0.5) - over, size = small ? Math.min(W * 0.76, H * 0.40) : Math.min(H * 0.70, W * 0.40);
    // the whale keeps to the middle of the water as it rises, and comes closer
    const near = clamp(1 - L / line), big = Math.min(W * (small ? 0.90 : 0.485 + 0.265 * near), H * (0.90 + 0.55 * near)), whale = [W * (small ? 0.515 : 0.53), L > 0 ? L + Math.max((H - L) * (0.46 + 0.04 * near), Math.min(big * 0.185, H * 0.3)) : H * 0.5 - over, big], year = [x, cy, Math.min(size * 0.8, (W * (small ? 0.88 : 0.50)) / 1.9)];
    // the Mac stands between the two lists, and the last whale swims in over the first message
    const mac = [fig[0] + fig[2] / 2, fig[1] + fig[3] / 2 - y, Math.min(fig[2] / 1.27, fig[3] / 0.96)], sky = clear[1] === first[1] ? columns[1][1][1] - first[1] : 300, last = smooth((y - end + H * 0.62) / (H * 0.52));
    const home = [W * (0.52 + 0.16 * (1 - last)), first[1] + sky * 0.50 - y, Math.min(W * (small ? 0.92 : 0.60), sky / 0.46)];
    const k = smooth((p + 0.16) / 0.50) + smooth((p - 0.90) / 0.38) + smooth((p - 1.90) / 0.38) + smooth((p - 2.90) / 0.38) + smooth((p - 3.84) / 0.90) + smooth((H * 1.10 - mac[1]) / (H * 0.52)) + last;
    const keep = [[text[0], text[1] - over, text[0] + text[2], text[1] + text[3] - over], ...columns[mac[1] > -mac[2] ? 0 : 1].map((r) => [r[0], r[1] - y, r[2], r[3] - y])];
    return { k, box: [whale, [x, cy, size], [x, cy, size], [x, cy, size], year, null, mac, home], win: [frame[0], frame[1] - y, frame[2], frame[3]], keep: keep.flat(), words: words(y), night: 1 };
  }
  /** The window itself shows once the messages have turned into it. */
  function seen(k, flips) {
    const o = root.classList.contains("deep") ? clamp(flips ? (k - 4.972) / 0.02 : (k - 4.74) / 0.22) : 1; if (win.dataset.o !== o.toFixed(2)) { win.dataset.o = o.toFixed(2); win.style.opacity = o; }
    if (k < 4.6 && !shots[0].classList.contains("on")) show(0);                             // they turn into the first screen, so that's the one to come back to
  }
  function sink() {
    const L = line - scrollY, deep = clamp((scrollY + innerHeight * 0.5 - line) / (total - innerHeight * 0.5));
    // the bar rises out of the water, exactly at the waterline
    wet.style.clipPath = L > 0 ? `inset(${Math.min(barH, L)}px 0 0)` : ""; wet.style.visibility = L < barH ? "" : "hidden"; dry.style.visibility = L > 0 ? "" : "hidden";
    const m = Math.round(years * (1 - deep));
    if (m !== month) { month = m; when.textContent = new Date(2019, 2 + m).toLocaleDateString("en", { month: "long", year: "numeric" }); }
    if ((L < barH) !== under) { under = !under; tint.content = under ? "#13211c" : "#a9cfe6"; }
    if (root.classList.contains("deep")) $("parts").style.opacity = words(scrollY);
    turnTo(Math.max(0, Math.min(3, Math.floor((scrollY - pin) / step - 0.08))));
  }
  let queued = false;
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; sink(); }); } }, { passive: true });
  hero.addEventListener("pointerdown", (e) => { if (sea && !e.target.closest("a")) sea.drop(e.clientX, e.clientY, 0.55); });

  /* ---------- start ---------- */
  const fonts = document.fonts ? Promise.all([document.fonts.load('500 44px "Instrument Sans"'), document.fonts.load('300 80px "Fraunces"')]).catch(() => {}) : Promise.resolve();
  fonts.then(() => {
    measure();
    try { if (sea) { sea.start(); requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("no-sea"))); } }
    catch (e) { console.warn("Recall: the sea couldn't be drawn,", e); root.classList.remove("deep"); win.style.opacity = ""; measure(); }
    if (sea && window.createImageBitmap) shots[0].decode().then(() => createImageBitmap(shots[0])).then((p) => sea.picture(p)).catch(() => {});      // for the backs of the bubbles
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
    new ResizeObserver(measure).observe(document.body); addEventListener("resize", measure); calm.addEventListener("change", measure);
  });
})();
