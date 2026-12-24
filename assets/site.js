/* The page above the sea: how it glides, what the shoal should be where, the tour of the app, the bar, and what happens after Download. */
(() => {
  const $ = (id) => document.getElementById(id), all = (s, el = document) => [...el.querySelectorAll(s)], clamp = (v) => Math.max(0, Math.min(1, v));
  const root = document.documentElement, sea = window.Sea, hero = $("hero"), stage = $("stage"), dive = $("app"), win = $("window"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  if (!sea) root.classList.remove("deep");                       // no sea to dive into: the same words, as an ordinary page

  /* ---------- the four parts: the page's place decides which is open, and clicking a name goes to its place ---------- */
  const parts = [...$("parts").children]; let open = 0, pin = 0, step = 500, beat = 300, len = 4000;
  function turnTo(i) {
    if (!sea || i === open) return; open = i;
    parts.forEach((p, n) => { p.classList.toggle("on", n === i); p.querySelector("button").setAttribute("aria-expanded", n === i); });
  }
  if (sea) parts.forEach((p, i) => {
    const h = p.firstElementChild, b = document.createElement("button"); b.type = "button"; b.append(...h.childNodes); b.setAttribute("aria-expanded", !i); h.append(b);
    b.addEventListener("click", () => ride(pin + (i + 0.5) * step));
  });

  /* ---------- the app: four screens, and a camera that goes close to one thing at a time ----------
     Pick a screen above it, click the icons down its own side, or just keep scrolling. Everything here is in the pictures' own pixels. */
  const PIC = [2320, 1504], pane = $("pane"), inside = pane.querySelector(".in"), spot = pane.querySelector(".spot"), shots = all("img", inside), tabs = [...$("tabs").children], hot = document.createElement("div");
  function show(i) { shots.forEach((s, n) => s.classList.toggle("on", n === i)); tabs.forEach((t, n) => t.setAttribute("aria-pressed", n === i)); }
  hot.className = "hot"; hot.setAttribute("aria-hidden", "true"); hot.innerHTML = shots.map(() => '<button type="button" tabindex="-1"></button>').join(""); inside.append(hot);
  const nums = (text) => text.split(" ").map(Number), LOOKS = [{ on: 0 }, ...[...$("points").children].map((li) => ({ li, on: +li.dataset.on, mark: nums(li.dataset.mark), see: nums(li.dataset.see), slim: nums(li.dataset.slim), near: nums(li.dataset.slimMark || li.dataset.mark), left: li.dataset.side === "left" }))];      // the whole window first
  for (const list of [[...hot.children], tabs]) list.forEach((b, i) => b.addEventListener("click", () => {
    if (!deep()) return show(i); sea.hurry(); ride(pin + 4 * step + (LOOKS.findIndex((l) => l.mark && l.on === i) + 0.5) * beat);
  }));
  const deep = () => !!sea && root.classList.contains("deep");
  const narrow = matchMedia("(max-width:620px)"), tour = $("tour"), framed = (l) => (narrow.matches ? l.near : l.mark); let low = 0;      // a phone, where the words go under the window. While there are none, the window waits a little lower
  // what the camera sees (left, top, width), where the gold frame is (left, top, width, height) and how far down the window is: now, how fast it's changing, and where it should end up
  const now = new Float64Array(8), pull = new Float64Array(8), lead = new Float64Array(8), goal = new Float64Array(8); let stop = 0, rest = false, paneW = 1, paneH = 1, turning = 0, due = null;
  /** What the camera should see for one of the looks: never so close that the picture goes soft, and with all of what the frame goes round (or at least its beginning). */
  function view(l) {
    const most = Math.min(PIC[0], (PIC[1] * paneW) / paneH); if (!l.mark) return [0, 0, most];
    const [x, y, wide] = narrow.matches ? l.slim : l.see, m = framed(l), tall = paneH / paneW, w = Math.min(most, Math.max(wide, (paneW * (devicePixelRatio || 1)) / 1.5, (m[3] + 40) / tall)), more = w - wide;
    const fit = (at, from, size, all, room) => Math.max(0, Math.min(all - room, from - 20, Math.max(at, from + size + 20 - room)));
    return [fit(x - more / 2, m[0], m[2], PIC[0], w), fit(y - (more * tall) / 2, m[1], m[3], PIC[1], w * tall), w];
  }
  function paint() {
    const k = paneW / now[2]; inside.style.transform = `translate(${(-now[0] * k).toFixed(2)}px,${(-now[1] * k).toFixed(2)}px) scale(${(PIC[0] / now[2]).toFixed(5)})`;
    spot.style.transform = `translate(${((now[3] - now[0]) * k).toFixed(2)}px,${((now[4] - now[1]) * k).toFixed(2)}px)`; spot.style.width = (now[5] * k).toFixed(2) + "px"; spot.style.height = (now[6] * k).toFixed(2) + "px";
    tour.style.transform = now[7] ? `translateY(${now[7].toFixed(2)}px)` : "";
  }
  /** The camera glides: it sets off gently, slows down gently, and can change its mind on the way. */
  function camera(dt) {
    if (rest) return; let far = 0;
    for (let i = 0; i < 8; i++) {
      lead[i] += (goal[i] - lead[i]) * (1 - Math.exp(-dt * 7)); const e = Math.exp(-dt * 5.2), d = now[i] - lead[i], c = (pull[i] + 5.2 * d) * dt;
      now[i] = lead[i] + (d + c) * e; pull[i] = (pull[i] - 5.2 * c) * e; far = Math.max(far, Math.abs(goal[i] - now[i]) + Math.abs(pull[i]) * 0.1);
    }
    if (due && far < 45) { due.classList.add("on"); due = null; }
    if (far < 0.4) settle(); else paint();
  }
  function settle() { now.set(goal); lead.set(goal); pull.fill(0); rest = true; paint(); }
  const all4 = () => [now[0], now[1], now[2], (now[2] * paneH) / paneW];
  function look(n, still) {
    const from = LOOKS[stop], l = LOOKS[n], same = from.on === l.on && from.mark && l.mark; stop = n; rest = false; due = null; clearTimeout(turning); show(l.on);
    LOOKS.forEach((o) => o.li && o !== l && o.li.classList.remove("on")); goal.set(view(l)); goal[7] = l.mark ? 0 : low; if (!l.mark) { spot.classList.remove("on"); goal.set([0, 0, goal[2], (goal[2] * paneH) / paneW], 3); if (still) settle(); return; }
    const frameIt = () => { goal.set(framed(l), 3); rest = false; spot.classList.add("on"); due = l.li; }, whole = [goal[0], goal[1], goal[2], (goal[2] * paneH) / paneW];
    if (still) { frameIt(); settle(); due = null; l.li.classList.add("on"); return; }
    if (!from.mark) { const edge = all4(); now.set(edge, 3); lead.set(edge, 3); pull.fill(0, 3, 7); }                              // the gold frame closes in on the thing from the edges of the window
    if (same || !from.mark) frameIt(); else { goal.set(whole, 3); turning = setTimeout(frameIt, 520); }                       // on another screen: it opens up first, and closes in again
  }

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
  const tint = document.querySelector("meta[name=theme-color]"), smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
  let line = 540, total = 4000, barH = 64, years = 0, under = false, W = 0, H = 0, end = 4000, frame = [0, 0, 1, 1], text = [0, 0, 1, 1], fig = [0, 0, 1, 1], first = [0, 0, 1, 1], clear = [0, 0, 1, 1], columns = [], edges = [], stops = [];
  function measure() {
    const get = hero.querySelector(".get"), foot = get.offsetTop + get.offsetHeight, place = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height]; };
    W = document.documentElement.clientWidth; H = root.classList.contains("deep") ? stage.offsetHeight : innerHeight; barH = dry.offsetHeight;
    line = hero.offsetTop + hero.offsetHeight; total = document.body.scrollHeight - line; end = document.documentElement.scrollHeight - innerHeight; root.style.setProperty("--surface", line + "px");
    if (deep()) tour.style.setProperty("--words", narrow.matches ? Math.max(...LOOKS.slice(1).map((l) => l.li.offsetHeight)) + "px" : "");
    const off0 = stage.getBoundingClientRect(), within = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top - off0.top, r.width, r.height]; };
    pin = place(dive)[1]; len = Math.max(1, dive.offsetHeight - H); step = len / (4 + 0.6 * LOOKS.length); beat = 0.6 * step; frame = within(pane); frame[1] -= now[7]; text = within($("parts")); low = narrow.matches && deep() ? Math.max(0, (H - frame[1] - frame[3] - within($("tabs"))[1] + now[7] + barH) / 2) : 0;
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
    // where the messages turn into something else: under water, at each of the other three parts, for the app's window, for the Mac, and for the last whale
    edges = [pin - H * 0.2, pin + step, pin + 2 * step, pin + 3 * step, pin + 4 * step, Math.min(pin + len + H * 0.16, fig[1] + fig[3] / 2 - H * 0.98), end - H * 0.6];
    for (let i = 1; i < 7; i++) edges[i] = Math.max(edges[i], edges[i - 1] + 1);
    // the places worth stopping at: the whale, each part, each look at the app, and the Mac
    stops = [edges[0] - 24, ...parts.map((_, i) => pin + (i + 0.5) * step), ...LOOKS.map((_, i) => pin + 4 * step + (i + 0.5) * beat), place($("private"))[1] - parseFloat(getComputedStyle(root).scrollPaddingTop)];
    // the camera's picture, and where the words about each thing go: under it or to its left, and over the window's edge if there's room
    paneW = pane.clientWidth; paneH = pane.clientHeight; const room = Math.max(0, (W - paneW) / 2 - 20);
    if (deep()) for (const l of LOOKS.slice(1)) {
      const v = view(l), k = paneW / v[2], [x, y, w, h] = l.mark.map((n, i) => (n - (i < 2 ? v[i] : 0)) * k), bw = l.li.offsetWidth, bh = l.li.offsetHeight; if (narrow.matches) { l.li.style.left = l.li.style.top = ""; continue; }
      l.li.style.left = Math.max(-room, Math.min(paneW + room - bw, l.left ? x - bw - 16 : x + 30)).toFixed(1) + "px"; l.li.style.top = Math.max(12, Math.min(paneH - bh - 12, l.left ? y + h * 0.5 - bh * 0.7 : y + h + 16)).toFixed(1) + "px";
    } else inside.style.transform = tour.style.transform = "";
    if (sea) sea.layout({ clear, pose, seen, tick, hz, line, total, sun, up });
    sink(); if (sea) { decide(0); if (deep()) look(stop, true); }
  }

  /* ---------- what the messages should be ----------
     Only that is decided here. How they get there is their own business (sea.js, "the swim"), and always takes the same calm while. */
  const SHAPE = [0, 1, 2, 3, 4, 5, 6, 8];                          // the whale, the four parts, the window, the Mac, and the whale again
  let aim = 0, shade = 0, since = 9, looked = 9, speed = 0, was = 0, fresh = 3, dived = 0;
  const inside4 = (n) => n > 0 && n < 5;                           // one of the four parts
  const wanted = (y) => { let n = 0; while (n < 7 && y > edges[n] + (aim > n ? -20 : 20)) n++; return n; };
  function decide(dt) {
    const y = scrollY; speed += ((dt ? Math.abs(y - was) / dt : 0) - speed) * (1 - Math.exp(-dt * 12)); was = y;
    let next = wanted(y), direct = calm.matches || fresh > 0; if (fresh > 0) fresh--;
    if (trip) {                                                    // following a link: straight to what's there, but not until it's nearly in sight
      const last = wanted(trip.to); next = Math.abs(trip.to - y) < H * 0.9 || (inside4(aim) && inside4(last)) ? last : aim; direct = true;
    }
    since += dt; looked += dt;
    if (next !== aim && (direct || !inside4(aim) || !inside4(next) || speed < step * 1.4 || since > 0.9)) { if (!aim || aim === 5) dived = 0; aim = next; since = 0; turnTo(Math.max(0, Math.min(3, aim - 1))); }      // however fast you go, each gets the time to form
    dived += dt;
    // the talk is there for the four parts, and leaves when the messages build the window
    const lit = inside4(aim) && y > pin - H * 0.17 && (dived > 0.5 || calm.matches || fresh > 0) ? 1 : 0, next2 = calm.matches || fresh > 0 ? lit : Math.abs(lit - shade) < 0.004 ? lit : shade + (lit - shade) * (1 - Math.exp(-dt * (lit ? 6 : 5)));
    if (next2 !== shade || !dt) { shade = next2; const d = deep(), p = $("parts"); p.style.opacity = d ? shade.toFixed(3) : ""; p.style.visibility = d && shade === 0 ? "hidden" : ""; }
    $("parts").classList.toggle("lit", !!lit); stage.classList.toggle("touring", aim > 4);
    // and in the window, one thing after another. The camera waits until the window is whole
    const f = aim < 5 ? 0 : ((trip && trip.to <= pin + len ? trip.to : y) - pin - 4 * step) / beat, n = Math.max(0, Math.min(LOOKS.length - 1, f > stop + 1.04 || f < stop - 0.04 ? Math.floor(f) : stop));
    if (n !== stop && (n === 0 || shown === 1) && (direct || speed < beat * 1.7 || looked > 0.8)) { look(n, calm.matches || fresh > 0); looked = 0; }
  }
  /** Where each shape goes on the screen just now: its middle and how big it is. */
  function pose() {
    const y = scrollY, L = line - y, rise = Math.max(0, pin - y) - Math.max(0, y - pin - len), small = W <= 900, free = text[1] - barH;             // the stage comes up from below, stays, and leaves at the top. On a small one the shape has what's free above the names
    const x = small ? W / 2 : W * 0.69, cy = (small ? barH + free * 0.52 : barH + (H - barH) * 0.5) + rise, size = small ? Math.min(W * (W > 620 ? 0.66 : 0.80), free * 0.86) : Math.min(H * 0.70, W * 0.40), part = [x, cy, size];
    // the whale keeps to the middle of the water as it rises, and comes a little closer
    const near = clamp(1 - L / line), big = Math.min(W * (small ? 0.90 : 0.485 + 0.13 * near), H * (0.90 + 0.30 * near)), whale = [W * (small ? 0.515 : 0.53), L + Math.max((H - L) * (0.46 + 0.04 * near), Math.min(big * 0.185, H * 0.3)), big];
    // the Mac stands between the two lists, and the last whale over the first message
    const mac = [fig[0] + fig[2] / 2, fig[1] + fig[3] / 2 - y, Math.min(fig[2] / 1.27, fig[3] / 0.96)], sky = clear[1] === first[1] ? columns[1][1][1] - first[1] : 300, home = [W * 0.52, first[1] + sky * 0.50 - y, Math.min(W * (small ? 0.92 : 0.60), sky / 0.46)];
    const keep = [[text[0], text[1] + (small ? 20 : 0) + rise, text[0] + text[2], text[1] + text[3] + rise], ...columns[mac[1] > -mac[2] ? 0 : 1].map((r) => [r[0], r[1] - y, r[2], r[3] - y])];
    return { goal: SHAPE[aim], box: [whale, part, part, part, [x, cy, Math.min(size * 0.8, (W * (small ? 0.88 : 0.50)) / 1.9)], [frame[0] + frame[2] / 2, frame[1] + now[7] + frame[3] / 2 + rise, frame[3]], mac, whale, home], win: [frame[0], frame[1] + now[7] + rise, frame[2], frame[3]],
      view: [now[0] / PIC[0], now[1] / PIC[1], now[2] / PIC[0], (now[2] * paneH) / paneW / PIC[1]], keep: keep.flat(), words: shade };
  }
  /** How much of the window itself shows. Until the messages have all turned over, that's nothing. */
  let shown = -1;
  function seen(share) {
    if (!deep()) share = 1; if (share === shown) return;
    win.style.transition = share < shown && !shots[0].classList.contains("on") ? "opacity .5s" : ""; win.style.opacity = shown = share;           // they turn into the first screen, and back out of it; from any other it just fades
  }

  /* ---------- the page glides ----------
     A wheel or a trackpad moves the page here instead of in the browser: evened out, in the same frame as the sea, and never faster than
     the water allows. Touch, the keys and the scroll bar work as always. */
  let at = 0, to = 0, going = false, trip = null, put = 0, most = 0, pulse = -1e9;
  const move = (y) => { scrollTo({ top: y, behavior: "instant" }); put = scrollY; }, beating = () => performance.now() - pulse < 300, alive = () => beating() && !calm.matches;
  /** The fastest it goes. Going back up is quicker. */
  const pace = (up) => { const f = (scrollY - pin) / step; return f < len / step ? (f < 3.7 ? step * 1.9 : beat * 1.5) * (up ? 1.6 : 1) : H * 3.2; };
  /** One flick, one thing. A trackpad goes on pushing for seconds after your fingers have left it, which would rush you past everything.
      So a push takes you to the next stop at most (three of them on the way up), unless it stays as strong as it was: then it's a hand that is still scrolling. */
  const push = { t: -1e9, way: 0, began: 0, rate: 0, crest: 0, low: 0, from: 0 };
  function reach(d, t) {
    const p = push, gap = t - p.t, way = Math.sign(d), rate = Math.abs(d) / Math.max(4, Math.min(34, gap)); p.t = t;
    if (gap > 150 || way !== p.way) { p.way = way; p.began = t; p.from = at; p.rate = p.crest = p.low = rate; }
    else {
      p.rate += (rate - p.rate) * (1 - Math.exp(-gap / 45)); p.crest = Math.max(p.rate, p.crest * Math.exp(-gap / 2500)); p.low = p.rate === p.crest ? p.rate : Math.min(p.low, p.rate);
      if (p.rate > p.low * 1.6 + 0.15) { p.began = t; p.from = at; p.low = p.crest = p.rate; }                                       // pushed again
      else if (t - p.began > 500 && p.rate > p.crest * 0.8) { p.from = at; return way * Infinity; }
    }
    const each = p.from < pin + 4 * step - 9 ? step : beat; return (way > 0 ? stops.find((s) => s > p.from + each * 0.45) : stops.findLast((s) => s < p.from - each * 2.45)) ?? way * Infinity;
  }
  function glide(dt) {
    if ((going || trip) && Math.abs(scrollY - put) > 3) { going = false; trip = null; }              // something else moved it
    if (trip) { trip.t = Math.min(1, trip.t + dt / trip.takes); move(trip.from + (trip.to - trip.from) * smooth(trip.t)); if (trip.t === 1) trip = null; return; }
    if (!going) return;
    const pull = 9; most += (pace(to < at) - most) * (1 - Math.exp(-dt * 8));
    const gap = Math.max(-most / pull, Math.min(most / pull, to - at)); to = at + gap; at += gap * (1 - Math.exp(-dt * pull)); if (Math.abs(to - at) < 0.4) { at = to; going = false; } move(at);
  }
  addEventListener("wheel", (e) => {
    if (!alive() || !e.cancelable || e.ctrlKey || e.shiftKey || sheet.open || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault(); if (!e.deltaY) return; trip = null; if (!going) { going = true; at = to = put = scrollY; most = pace(e.deltaY < 0); }
    const d = e.deltaY * (e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? H : 1), far = reach(d, e.timeStamp);
    to = Math.max(0, Math.min(end, d > 0 ? Math.max(to, Math.min(to + d, far)) : Math.min(to, Math.max(to + d, far))));
  }, { passive: false });
  /** Takes you to a place on the page: longer for further, but never long. */
  function ride(y) {
    y = Math.max(0, Math.min(end, y)); if (!alive()) return scrollTo({ top: y, behavior: "instant" });
    going = false; put = scrollY; trip = { from: scrollY, to: y, t: 0, takes: Math.max(1.1, Math.min(2.8, 0.9 + Math.abs(y - scrollY) / 2000)) };
  }
  if (sea) document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]:not(.skip)'), el = a && document.getElementById(a.hash.slice(1)); if (!el || !alive() || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); const top = el === document.body; history.pushState(null, "", top ? location.pathname + location.search : a.hash);
    ride(top ? 0 : el.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(el).scrollMarginTop) - parseFloat(getComputedStyle(root).scrollPaddingTop));
    if (!top) { el.tabIndex = -1; el.focus({ preventScroll: true }); }
  });
  addEventListener("popstate", () => { going = false; trip = null; });                          // Back, while still on the way there: the browser takes it from here
  /** Space and the page keys go from stop to stop as well: a screenful would jump over some. */
  addEventListener("keydown", (e) => {
    const way = e.key === "PageDown" || (e.key === " " && !e.shiftKey) ? 1 : e.key === "PageUp" || e.key === " " ? -1 : 0; if (!way || !alive() || e.metaKey || e.ctrlKey || e.altKey || sheet.open || (e.key === " " && e.target.closest?.("button"))) return;
    const y = trip ? trip.to : scrollY, next = way > 0 ? stops.find((s) => s > y + 8) : stops.findLast((s) => s < y - 8);
    if (next === undefined || Math.abs(next - y) > H * 1.4) return; e.preventDefault(); ride(next);
  });
  /** Called by the sea at the start of each of its frames. */
  function tick(dt) { pulse = performance.now(); glide(dt); decide(dt); camera(dt); if (scrollY !== sunk) sink(); }

  let sunk = -1;
  function sink() {
    const y = sunk = scrollY, L = line - y, down = clamp((y + innerHeight * 0.5 - line) / (total - innerHeight * 0.5));
    // the bar rises out of the water, exactly at the waterline
    wet.style.clipPath = L > 0 ? `inset(${Math.min(barH, L)}px 0 0)` : ""; wet.style.visibility = L < barH ? "" : "hidden"; dry.style.visibility = L > 0 ? "" : "hidden";
    const y4 = Math.round(2019 + (new Date().getFullYear() - 2019) * (1 - down)); if (y4 !== years) when.textContent = years = y4;
    if ((L < barH) !== under) { under = !under; tint.content = under ? "#13211c" : "#a9cfe6"; }
  }
  addEventListener("scroll", () => { if (!beating()) requestAnimationFrame(sink); }, { passive: true });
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
