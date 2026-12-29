/* All search and conversation examples run in this tab with fictional data. */
(() => {
  const $ = id => document.getElementById(id);
  const all = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement;
  const {chats, search} = window.sampleIndex || {chats:[], search:()=>[]};
  const isDark = () => root.classList.contains('dark');
  const asset = name => 'assets/' + name + (isDark() ? '' : '-light') + '.webp?v=' + (name.startsWith('app-') ? 14 : 10);
  const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const art = name => ['paper','photo','money','key','bubble'].includes(name)
    ? '<i class="object" aria-hidden="true" data-icon="'+name+'"></i>'
    : '<img alt="" data-art="'+name+'" src="' + asset(name) + '" width="44" height="44">';
  root.classList.add("js");

  const mobile = document.querySelector('.mobile');
  function menu(open) {
    $('bar').classList.toggle('open',open);
    mobile.setAttribute('aria-expanded',String(open));
    mobile.setAttribute('aria-label',open ? 'Close menu' : 'Menu');
    if (open) $('nav').querySelector('a').focus({preventScroll:true});
  }
  mobile.onclick = () => menu(!$('bar').classList.contains('open'));
  document.addEventListener('focusin', e => {
    if ($('bar').classList.contains('open') && !mobile.contains(e.target) && !$('nav').contains(e.target)) menu(false);
  });
  matchMedia('(max-width:900px)').addEventListener('change', () => menu(false));
  document.addEventListener('click', e => {
    if ($('bar').classList.contains('open') && !mobile.contains(e.target)) menu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && $('bar').classList.contains('open')) { menu(false); mobile.focus(); }
  });

  // Keep real links for bookmarks and new tabs, but don't add a history entry per stop.
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target.closest('a[href^="#"]');
    const target = link && $(link.hash.slice(1));
    if (!target) return;
    e.preventDefault();
    if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
    (target === $('demo') ? $('q') : target).focus({ preventScroll: true });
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

  // Each set of panels shares a grid cell. Inactive content contributes its
  // intrinsic height, but is excluded from focus, pointer and screen reader use.
  function setupTabs(group, onChange) {
    const buttons = all('[role=tab]',group);
    const panels = buttons.map(b => $(b.getAttribute('aria-controls')));
    function select(index) {
      group.style.setProperty('--selected',index);
      buttons.forEach((b,i) => {
        b.tabIndex = index === i ? 0 : -1;
        b.setAttribute('aria-selected',String(i === index));
        panels[i].inert = i !== index;
      });
    }
    buttons.forEach((button,i) => {
      const panel = panels[i];
      button.id = 'tab-'+panel.id;
      panel.hidden = false;
      panel.setAttribute('role','tabpanel');
      panel.setAttribute('aria-labelledby',button.id);
      if (!onChange) panel.tabIndex = 0;
      button.onclick = () => { select(i); onChange?.(i); };
      button.onkeydown = e => {
        const last = buttons.length-1;
        const next = {ArrowRight:i===last ? 0:i+1, ArrowLeft:i===0 ? last:i-1, Home:0, End:last}[e.key];
        if (next === undefined) return;
        e.preventDefault();
        buttons[next].focus({preventScroll:true});
        buttons[next].click();
      };
    });
    select(0);
    group.hidden = false;
  }
  setupTabs(document.querySelector('.privacy-tabs'));

  // Reuse the small key already in the search bar, then decode the large one
  // just before the visitor reaches the privacy illustration.
  const key = document.querySelector('[data-detail]');
  function loadKey() {
    key.dataset.art = key.dataset.detail;
    key.src = asset(key.dataset.art);
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry=>entry.isIntersecting)) return;
      observer.disconnect();
      loadKey();
    },{rootMargin:'450px'});
    observer.observe(key);
  } else loadKey();

  function marked(text, marks) {
    let out = "", at = 0;
    for (const m of [...new Set(marks)].sort((a, b) => a.at - b.at)) { out += esc(text.slice(at, m.at)) + "<mark>" + esc(text.slice(m.at, m.end)) + "</mark>"; at = m.end; }
    return out + esc(text.slice(at));
  }
  const sender = (c) => (c.who || "You") + (c.chat ? (c.who || / (trip|gang|ops|hunt)$/.test(c.chat) ? " in " : " to ") + c.chat : "");


  /* ---------- a word at the bottom of the screen ---------- */
  const toast = $("toast"); let hush = 0;
  function say(text) { toast.textContent = text; toast.classList.add("on"); clearTimeout(hush); hush = setTimeout(() => toast.classList.remove("on"), 2600); }
  const copy = (text, done) => (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => say(done), () => say("Your browser didn’t allow copying"));
  const closesOutside = (box) => box.addEventListener("pointerdown", (e) => {
    const r = box.getBoundingClientRect();
    if (e.target === box && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) box.close();
  });


  /* ---------- quick search: the app’s default shortcut, working here ---------- */
  const palette = $("palette"), pq = $("pq"), list = $("phits"), label = $("plabel"), keys = $("keys");
  const recent = chats.flatMap((c, id) => (c.thing ? [{ id, marks: [] }] : [])).slice(0, 4);
  let picks = [], pick = 0;
  function fill() {
    const text = pq.value.trim(); picks = text ? search(text).slice(0, 5) : recent;
    label.textContent = text ? (picks.length ? 'Sample results' : 'No matches. Try “Bali” or “rent”.') : 'Recent in your Vault';
    list.innerHTML = picks.map((r, i) => {
      const c = chats[r.id]; r.lifts = c.thing && (!text || !i);
      return `<li role="option" id="p${i}">` + (r.lifts
        ? `<img src="${asset(c.thing)}" alt="" width="46" height="46"><div><small>${esc(c.label)}, from ${esc(sender(c).replace(/^Your/, "your"))}</small><strong>${esc(c.value)}</strong></div>`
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
    copy(r.lifts ? c.value : c.text, r.lifts ? "Copied the sample value" : "Copied the sample message");
  }
  function openQuick() {
    if (document.querySelector("dialog[open]")) return;
    menu(false);
    pq.value = "";
    fill();
    palette.showModal();
    pq.focus();
  }
  addEventListener("keydown", (e) => { if (e.altKey && e.ctrlKey && e.code === "Space" && !e.metaKey && !e.shiftKey && !e.repeat) { e.preventDefault(); palette.open ? palette.close() : openQuick(); } });
  keys.addEventListener("click", openQuick);

  pq.addEventListener("input", fill);
  pq.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "ArrowDown") { e.preventDefault(); choose(pick + 1); } else if (e.key === "ArrowUp") { e.preventDefault(); choose(pick - 1); } else if (e.key === "Enter") { e.preventDefault(); take(); }
  });
  list.addEventListener("pointermove", (e) => { const li = e.target.closest("li"); if (li && +li.id.slice(1) !== pick) choose(+li.id.slice(1)); });
  list.addEventListener("click", (e) => { const li = e.target.closest("li"); if (li) { choose(+li.id.slice(1)); take(); } });


  // The main field opens a conversation. The separate Quick Search palette copies sample values.
  const q = $('q');
  const matches = document.querySelector('.matches');
  const detail = $('detail');
  const sheet = $('sheet');
  // Reuse the painted desktop inside the curved lip of the search window.
  // The sampled area gets slightly smaller as the glass bends at its edge.
  const hero = $('hero'), demo = $('demo');
  function lens() {
    const bg = hero.getBoundingClientRect(), box = demo.getBoundingClientRect();
    const narrow = matchMedia('(max-width:600px)').matches;
    const ratio = isDark() ? (narrow ? 589 : 1009)/822 : (narrow ? 1176 : 2048)/1642;
    const width = Math.max(bg.width, bg.height*ratio);
    const height = width/ratio;
    const alignY = isDark() ? .28 : .36;
    const scale = 1.075;
    const x = (bg.width-width)/2 - (box.left-bg.left);
    const y = (bg.height-height)*alignY - (box.top-bg.top);
    const offset = (start, size) => Math.round(start*scale + size*(1-scale)/2)+'px';
    demo.style.setProperty('--sample-size',Math.round(width*scale)+'px auto');
    demo.style.setProperty('--sample-at',offset(x,box.width)+' '+offset(y,box.height));
  }
  const resize = new ResizeObserver(lens);
  resize.observe(hero);
  resize.observe(demo);
  document.fonts.ready.then(lens);
  // The preview and the large painting share their crop. Only fade the
  // sharpening layer when the browser has to wait for it.
  const preload = all('link[as=image]').find(link=>matchMedia(link.media).matches);
  const reveal = () => hero.classList.remove('developing');
  if (preload && !performance.getEntriesByName(preload.href).length && document.readyState!=='complete') {
    hero.classList.add('developing');
    preload.addEventListener('load',reveal,{once:true});
    preload.addEventListener('error',reveal,{once:true});
    addEventListener('load',reveal,{once:true});
    matchMedia(preload.media).addEventListener('change',reveal,{once:true});
  }

  const follow = matchMedia('(pointer:fine) and (prefers-reduced-motion:no-preference) and (prefers-contrast:no-preference)');
  const opaque = matchMedia('(prefers-reduced-transparency:reduce)');
  let shineFrame;
  for (const surface of all('#demo,nav,.theme,.primary,.tries button,[role=tablist],#guide')) {
    surface.addEventListener('pointermove',e => {
      if (!follow.matches || opaque.matches || e.pointerType==='touch') return;
      cancelAnimationFrame(shineFrame);
      shineFrame = requestAnimationFrame(()=>{
        const rect = surface.getBoundingClientRect();
        surface.style.setProperty('--light-x',Math.round(e.clientX-rect.left)+'px');
        surface.style.setProperty('--light-y',Math.round(e.clientY-rect.top)+'px');
      });
    });
    surface.addEventListener('pointerleave',()=>{
      cancelAnimationFrame(shineFrame);
      surface.style.removeProperty('--light-x');
      surface.style.removeProperty('--light-y');
    });
  }
  for (const dialog of all('dialog')) {
    dialog.querySelector('.dismiss').onclick = () => dialog.close();
    closesOutside(dialog);
  }
  const browse = detail.querySelector('.browse');
  function show(content, browsing = false) {
    browse.hidden = !browsing;
    detail.querySelector('.detail').innerHTML = content;
    if (!detail.open) detail.showModal();
  }
  function conversation(c, marks = [], browsing = false) {
    if (!c) return;
    const index = chats.indexOf(c);
    const sameChat = other => (other.chat || other.who) === (c.chat || c.who);
    const previous = chats.slice(index+1).find(sameChat);
    const following = chats.slice(0,index).reverse().find(sameChat);
    const adjacent = (text,other) => {
      if (text) return `<p class="outgoing">${esc(text)}</p>`;
      if (!other) return '';
      return `<p class="${other.who ? 'incoming':'outgoing'}"><small>${esc(other.who || 'You')} · ${esc(other.when)}</small>${esc(other.text)}</p>`;
    };
    show(`<p class="label">Sample chat</p><h2 id="dialog-title">${esc(c.chat || c.who)}</h2>
      <div class="bubbles">${adjacent(c.before,previous)}
        <p class="match ${c.who?'incoming':'outgoing'}">${art(c.thing || 'bubble')}
          <small>${esc(c.who || 'You')} · ${esc(c.when)}</small>${marked(c.text,marks)}
        </p>${adjacent(c.after,following)}
      </div>`,browsing);
  }
  let hits = [], viewed = 0;
  function readMatch(i) {
    if (!hits[i]) return;
    viewed = i;
    const {id,marks} = hits[i];
    $('position').textContent = (i+1)+' of '+hits.length;
    $('earlier').disabled = i===0;
    $('later').disabled = i===hits.length-1;
    conversation(chats[id],marks,true);
    detail.scrollTop = 0;
    if (document.activeElement === document.body) detail.querySelector('.dismiss').focus({preventScroll:true});
  }
  $('earlier').onclick = () => readMatch(viewed-1);
  $('later').onclick = () => readMatch(viewed+1);
  detail.onkeydown = e => {
    if (browse.hidden || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
      e.preventDefault();
      readMatch(viewed + (e.key==='ArrowLeft' ? -1 : 1));
    }
  };
  detail.onclose = () => {
    if (browse.hidden || detail.open || !matches.contains(document.activeElement)) return;
    const row = matches.children[viewed];
    row?.focus({preventScroll:true});
    row?.scrollIntoView({block:'nearest',behavior:'instant'});
  };
  function run(initial = false) {
    const term = q.value.trim();
    hits = term ? search(term) : recent;
    $('demo').classList.toggle('no-hits',!hits.length);
    $('clear').hidden = !q.value;
    $('count').textContent = !chats.length ? 'Sample chats unavailable' :
      term ? `Sample chats · ${hits.length} found` : 'Recent samples';
    // Adopt the rendered rows, including the scroll surface, until the first edit.
    if (!initial || term !== q.defaultValue || !chats.length) {
      matches.innerHTML = hits.map(({id,marks}) => {
        const c = chats[id];
        return `<button class="hit" aria-haspopup="dialog">${art(c.thing || 'bubble')}
          <span><span class="person">${esc(c.who || 'You')}<small>${esc(c.label || c.chat || 'Message')}</small></span>
          <span class="snippet">${marked(c.text, marks)}</span></span>
          <time>${esc(c.when)}</time><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 5v6a3 3 0 0 1-3 3H4m5-5-5 5 5 5"/></svg>
        </button>`;
      }).join('') || (chats.length
        ? '<p class="empty">No matches. <button>Try “Bali”</button></p>'
        : '<p class="empty">Couldn’t load the sample chats. <button>Reload</button></p>');
    }
    matches.scrollTop = 0;
    if (!hits.length) matches.querySelector('button').onclick = () => {
      if (!chats.length) return location.reload();
      sample('Bali');
      q.focus({preventScroll:true});
    };
    all('.hit',matches).forEach((button,i) => {
      button.tabIndex = i===0 ? 0:-1;
      button.onfocus = () => {
        const previous = matches.querySelector('[tabindex="0"]');
        if (previous) previous.tabIndex=-1;
        button.tabIndex=0;
      };
      button.onclick = () => readMatch(i);
      button.onkeydown = e => {
        if (e.key === 'Escape') return q.focus();
        if (!['ArrowUp','ArrowDown'].includes(e.key)) return;
        e.preventDefault();
        const other = e.key === 'ArrowUp' ? button.previousElementSibling : button.nextElementSibling;
        (other || (e.key === 'ArrowUp' ? q : button)).focus({preventScroll:true});
        if (other) other.scrollIntoView({block:'nearest',behavior:'instant'});
      };
    });
    all('[data-example]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.example.toLowerCase() === term.toLowerCase())));
  }
  function sample(word) {
    q.value = word;
    matches.classList.add('changed');
    run();
  }
  function focusSearch() {
    q.focus();
    q.select();
  }
  q.oninput = () => {matches.classList.remove('changed');run();};
  q.onfocus = () => {
    if (document.querySelector('[data-example][aria-pressed="true"]')) q.select();
  };
  q.onkeydown = e => {
    if (e.isComposing) return;
    if (e.key === 'Escape') sample('');
    if (['ArrowDown','Enter'].includes(e.key)) {
      e.preventDefault();
      const first = matches.querySelector('.hit');
      if (e.key === 'Enter') first?.click();
      else first?.focus();
    }
  };
  $('clear').onclick = () => { sample(''); q.focus(); };
  document.querySelector('.shortcut').onclick = focusSearch;
  addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase()==='k' && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      focusSearch();
    }
  });
  all('[data-example]').forEach(b => b.onclick = () => sample(b.dataset.example));
  all('[data-story]').forEach(b => b.onclick = () => conversation(chats.find(c => c.story === b.dataset.story)));
  run(true);

  // The guide illustrates each step. It never opens settings or checks the user's Mac.
  const guide = $('guide');
  const pages = all('.guide-text section',sheet);
  const demos = all('.scene-demo',sheet);
  const motion = sheet.querySelector('.motion');
  const back = sheet.querySelector('.previous');
  const next = sheet.querySelector('.next');
  const track = sheet.querySelector('.guide-track');
  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let step = 0;
  const markers = pages.map((page, i) => {
    const button = document.createElement('button');
    button.title = (i+1)+'. '+page.querySelector('h3').textContent;
    button.setAttribute('aria-label',button.title);
    button.onclick = () => showStep(i);
    return track.appendChild(button);
  });
  function motionLabel(label) {
    motion.dataset.mode = label.toLowerCase();
    motion.setAttribute('aria-label',label+' animation');
    motion.querySelector('span').textContent = label;
  }
  function showStep(index) {
    step = index;
    markers.forEach((b,i) => {
      if (step === i) b.setAttribute('aria-current','step');
      else b.removeAttribute('aria-current');
      b.classList.toggle('visited',i<step);
      demos[i].hidden = pages[i].inert = i!==step;
    });
    $('guide-count').textContent = 'Step '+(step+1)+' of '+pages.length;
    sheet.querySelector('.mini-bar span').textContent = pages[step].dataset.title;
    if (step===0 && document.activeElement===back) next.focus({preventScroll:true});
    back.disabled = step===0;
    const last = step===pages.length-1;
    next.querySelector('span').textContent = last ? 'Done' : 'Next step';
    next.classList.toggle('done',last);
    motion.hidden = reduced.matches;
    motionLabel('Pause');
    const scene = demos[step];
    const animations = scene.getAnimations({subtree:true});
    animations.forEach(a => { a.currentTime=0; a.play(); });
    Promise.all(animations.map(a=>a.finished)).then(() => {
      if (!scene.hidden && animations.every(a=>a.playState==='finished')) motionLabel('Replay');
    }, () => {}); // An unfinished scene is cancelled when the visitor changes steps.
  }
  motion.onclick = () => {
    if (motion.dataset.mode==='replay') return showStep(step);
    const pause = motion.dataset.mode==='pause';
    for (const a of demos[step].getAnimations({subtree:true})) {
      if (pause) a.pause();
      else a.play();
    }
    motionLabel(pause ? 'Resume':'Pause');
  };
  back.onclick = () => showStep(step-1);
  next.onclick = () => step===pages.length-1 ? sheet.close() : showStep(step+1);
  sheet.onkeydown = e => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
    if (e.key==='ArrowRight' && step<pages.length-1) showStep(step+1);
    else if (e.key==='ArrowLeft' && step>0) showStep(step-1);
    else return;
    e.preventDefault();
    if (track.contains(e.target)) markers[step].focus({preventScroll:true});
  };
  reduced.addEventListener('change',() => { if (sheet.open) showStep(step); });
  function openGuide(index = 0) {
    sheet.showModal();
    showStep(index);
    sheet.scrollTop=0;
  }
  guide.hidden = false;
  guide.onclick = () => openGuide();
  for (const button of all('#steps [data-step]')) {
    button.hidden = false;
    button.onclick = () => openGuide(Number(button.dataset.step));
  }

  // Play each illustration once when it comes into view. Leave the text and
  // controls in place, including when motion is reduced or scripting is off.
  if ('IntersectionObserver' in window && !reduced.matches) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio < .45) continue;
        entry.target.classList.add('arrived');
        reveal.unobserve(entry.target);
      }
    },{threshold:.45});
    all('#steps .illustration').forEach(picture=>reveal.observe(picture));
  }

  // Keep ordinary, versioned installer links for Macs and non-scripted browsers.
  const onMac = /Mac/.test(navigator.platform || navigator.userAgent) && !/iPhone|iPad|Mobile/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1);
  async function send() {
    const url = 'https://recall.morrowcache.com/';
    if (navigator.share) {
      try { return await navigator.share({title:'Recall for Mac',url}); }
      catch (e) { if (e.name === 'AbortError') return; }
    }
    await copy(url, 'Link copied. Open it on your Mac.');
  }
  for (const link of all('[data-get]')) {
    if (!onMac) link.textContent = link.dataset.get === 'short' || link.closest('table') ? 'Send to Mac' : 'Send it to my Mac';
    else link.setAttribute('aria-haspopup','dialog');
    link.onclick = e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!onMac) { e.preventDefault(); send(); }
      else if (!sheet.open) openGuide();
    };
  }

  // Each light capture is a compact Mac window. Dark captures use the wide layout.
  const views = all('.view');
  let active = views[0], detailButton = null;
  function zoomTo(button) {
    detailButton = button;
    const frame = active.querySelector('.frame');
    const inside = frame.querySelector('.inside');
    frame.classList.toggle('near',!!button);
    active.querySelector('.reset').hidden = !button;
    all('[data-box]',active).forEach(b => b.setAttribute('aria-pressed',String(b === button)));
    if (!button) { inside.style.transform = ''; return; }
    const small = frame.clientWidth < 550;
    const box = isDark() ? (small && button.dataset.small || button.dataset.box) : button.dataset.light;
    const [x,y,w,h] = box.split(' ').map(Number);
    const [width,height] = isDark() ? [2880,1730] : [2200,1504];
    const zoom = Math.max(1,Math.min(small ? 3 : 1.86,width/(w+88),height/(h+80)));
    const place = (mid,size) => Math.min(0, Math.max(1-zoom,.5 - mid/size*zoom))*100;
    inside.style.transform = `translate(${place(x+w/2,width)}%,${place(y+h/2,height)}%) scale(${zoom})`;
    Object.assign(frame.querySelector('.spot').style,{
      left:100*x/width+'%',top:100*y/height+'%',width:100*w/width+'%',height:100*h/height+'%'
    });
  }
  // Start preparing the first window as the tour enters the viewport.
  let tourReady = !('IntersectionObserver' in window);
  if (!tourReady) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      tourReady = true;
      observer.disconnect();
      updateScreen();
    },{rootMargin:'100px'});
    observer.observe(views[0]);
    addEventListener('scroll',() => {
      if (tourReady || scrollY < 1 || navigator.connection?.saveData) return;
      tourReady = true;
      observer.disconnect();
      updateScreen();
    },{once:true,passive:true});
  }
  function updateScreen(view = active, retrying = false) {
    if (!tourReady) return;
    const image = view.querySelector('img');
    const frame = view.querySelector('.frame');
    const src = asset('app-'+image.dataset.screen);
    image.fetchPriority = view===active ? 'auto':'low';
    if (image.getAttribute('src')===src && !retrying) return;
    frame.classList.remove('failed');
    frame.setAttribute('aria-busy','true');
    frame.querySelector('.retry')?.remove();
    image.onload = () => frame.removeAttribute('aria-busy');
    image.onerror = () => {
      frame.removeAttribute('aria-busy');
      frame.classList.add('failed');
      const retry = document.createElement('button');
      retry.className='retry';
      retry.textContent='Preview unavailable · Retry';
      retry.onclick = e => {e.stopPropagation(); updateScreen(view,true);};
      frame.append(retry);
    };
    image.src = src;
  }
  function selectView(index) {
    if (views[index] !== active) zoomTo(null);
    active = views[index];
    updateScreen();
    zoomTo(null);
  }
  all('[data-box]').forEach(b => {
    b.disabled = false;
    b.onclick = () => zoomTo(detailButton === b ? null : b);
  });
  setupTabs(document.querySelector('.tabs'),i => { tourReady=true; selectView(i); });
  for (const el of all('a[href="#app"],.tabs [role=tab]')) {
    const prepare = () => {
      if (navigator.connection?.saveData) return;
      tourReady = true;
      updateScreen($(el.getAttribute('aria-controls')) || active);
    };
    el.addEventListener('pointerenter', prepare);
    el.addEventListener('focus', prepare);
  }
  all('.frame').forEach(frame => frame.onclick = () => zoomTo(detailButton ? null : active.querySelector('[data-box]')));
  new ResizeObserver(() => { if (detailButton) zoomTo(detailButton); }).observe($('app'));
  selectView(0);

  // Every navigation starts dark. A theme choice belongs to this open page only.
  const theme = document.querySelector('.theme');
  const artwork = document.querySelector('.artwork');
  const credits = document.querySelector('.credits');
  theme.hidden = artwork.hidden = credits.hidden = false;
  function useTheme() {
    const dark = root.classList.toggle('dark');
    theme.setAttribute('aria-label',dark ? 'Switch to light mode' : 'Switch to dark mode');
    artwork.querySelector('span').textContent = dark ? 'The Olive Trees, 1889' : 'Cliff Walk at Pourville, 1882';
    document.querySelector('meta[name=theme-color]').content = dark ? '#161605':'#f5f4ed';
    all('img[data-art]').forEach(img => img.src = asset(img.dataset.art));
    // Keep the selected match, focus, and scroll offset when switching themes.
    lens();
    reveal();
    updateScreen();
    zoomTo(detailButton);
  }
  theme.onclick = () => {
    if (document.startViewTransition && !reduced.matches && !opaque.matches) document.startViewTransition(useTheme);
    else useTheme();
  };
  credits.onclick = artwork.onclick = () => show(`
    <p class="label">Artwork</p><h2 id="dialog-title">From the Mac app.</h2>
    <p><b>The Olive Trees</b><br>Vincent van Gogh, 1889<br>The Museum of Modern Art, New York</p>
    <p><b>Cliff Walk at Pourville</b><br>Claude Monet, 1882<br>Art Institute of Chicago, Mr. and Mrs. Lewis Larned Coburn Memorial Collection, 1933.443</p>
    <p>Public-domain paintings via Wikimedia Commons. Sea Glass illustrations from Recall.</p>`);
})();
