/* No Need Ask IO — agents ask an ePartner question, get the steps with screenshots of where to tap.
   Guides + screenshots come from the team server (team code) and are kept on the phone (works offline).
   Questions the guides can't answer go to the AI on the team server, which only answers from the ePartner library. */
(function () {
  const CFG = window.NNA_CONFIG, M = window.NNMatch;
  const $ = (s, el) => (el || document).querySelector(s), $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const load = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const save = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const ICON = {
    back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
    home: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
    more: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    chev: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>',
    pin: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    cam: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    clip: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11.5l-8.2 8.2a5 5 0 01-7.1-7.1l8.5-8.5a3.3 3.3 0 014.7 4.7l-8.4 8.4a1.7 1.7 0 01-2.4-2.4l7.7-7.7"/></svg>',
    spark: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 6.3L20 10l-5.8 1.7L12 18l-2.2-6.3L4 10l5.8-1.7z"/></svg>'
  };
  const POPULAR = ['login', 'commission', 'dcms', 'forms', 'client-details', 'e-policy', 'icm', 'cs-status', 'hotline', 'tcf', 'mpos', 'inbox', 'underwriting', 'product', 'pdf-passcode', 'rop', 'cs-manual'];

  /* ---------- the 4 categories: each one tells the AI which part of the library to read first ---------- */
  const CAT_ICON = {
    epartner: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4M7 9h6M7 12h10"/></svg>',
    uw: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6z"/><path d="M12 9v6M9 12h6"/></svg>',
    cs: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13v-1a8 8 0 0116 0v1"/><rect x="3" y="13" width="4" height="6" rx="1.5"/><rect x="17" y="13" width="4" height="6" rx="1.5"/><path d="M19 19c0 1.5-2 2.5-5 2.5"/></svg>',
    product: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/></svg>'
  };
  const CATS = {
    epartner: {title: 'What do you need in ePartner', zh: 'ePartner 怎么用', sub: 'Step by step', src: 'the step-by-step guides and ePartner pages', desc: 'Commission, login, forms, e-Policy, ICM, DCMS…',
      ph: 'e.g. How to check my commission?  /  怎样下载电子保单？  /  Macam mana nak hantar ICM?', guides: POPULAR, chips: []},
    uw: {title: 'Underwriting guide', zh: '核保指南 · 投保前', sub: 'Before in force', src: 'the Field Underwriting Guide', desc: 'Medical checks, health conditions, limits, panel clinics',
      ph: 'e.g. Client has diabetes, can still buy?  /  客户有高血压可以买吗？', guides: ['underwriting', 'panel', 'nftf'], clinic: true,
      chips: ['When does my client need a medical check-up?', 'Client has diabetes, can he still buy?', 'Client has high blood pressure, can he buy?', 'What is the BMI limit?',
        'How long are medical reports valid?', 'Who pays for the medical report?', 'Can a foreigner buy?', 'Who counts as a smoker?', 'Maximum cover for a housewife or student?', 'Can I submit without meeting the client face to face?']},
    cs: {title: 'Customer service', zh: '客户服务 · 已生效保单', sub: 'Policy already in force', src: 'the Customer Service Manual', desc: 'Surrender, loan, nominee, address, lapse, claims…',
      ph: 'e.g. Client wants to change nominee  /  客户想退保  /  polisi luput', guides: ['cs-status', 'cs-manual', 'claim', 'e-policy', 'premium-statement', 'rop'],
      chips: ['Client wants to surrender: documents and how long?', 'How much can the client borrow (policy loan)?', 'Policy lapsed: how to reinstate?', 'Client cannot afford the premium any more: options?',
        'Change nominee: what documents?', 'Client moved house: change address', 'Change payment from monthly to yearly', 'ILP partial withdrawal', 'ILP fund switching',
        'Cancel within the free-look period', 'Add a rider to an existing policy', 'Client lost the policy contract', 'How do I submit a claim?']},
    product: {title: 'Product details', zh: '产品资料', sub: 'Plans and riders', src: 'the Agency Manuals and FAQs', desc: 'SPY, SHP, GMV, CI riders, waivers…',
      ph: 'e.g. SHP entry age?  /  SMCC 可以赔几次？  /  SPY-100 vs SPY-80', guides: ['product', 'fund-price'],
      chips: ['SPY-100 vs SPY-80', 'Smart Health Protector (SHP)', 'GREAT MediValue (GMV)', 'SHP or GMV: which one?', 'Smart Multi Critical Care (SMCC)', 'Smart Critical Relief (SCR)',
        'Smart Early Payout CriticalCare (U806)', 'IL CI Benefit Rider (U807)', 'Waiver riders U808 and U810', 'Smart Baby Shield Plus', 'Smart Revive Max (SRM)', 'SmartProtect Junior (SPJ)',
        'SmartProtect Wealth Plus', 'Smart Wealth Global / Prestige Wealth Global', 'GREAT Wealth Enhancer (GWE)'],
      ask: c => /:|\?| vs /.test(c) ? c : `${c}: key facts (who can buy, entry age, what it covers, main benefits)`}
  };
  const catQ = (id, c) => CATS[id] && CATS[id].ask ? CATS[id].ask(c) : c;

  /* ---------- storage: the pack (about 2 MB) lives in IndexedDB ---------- */
  const DB = (() => {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('nnaio', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
    const tx = (mode, fn) => open().then(db => new Promise((ok, no) => { const t = db.transaction('kv', mode); const r = fn(t.objectStore('kv')); t.oncomplete = () => ok(r && r.result); t.onerror = () => no(t.error); }));
    return {get: k => tx('readonly', s => s.get(k)), set: (k, v) => tx('readwrite', s => s.put(v, k)), del: k => tx('readwrite', s => s.delete(k))};
  })();

  let PACK = null, packState = null, syncing = null;
  const session = () => load('nnaio.session', null) || load('rff.session', null);

  async function post(body, who) {
    const s = who || session(); if (!s) throw {code: 'unauthorized'};
    let r;
    try { r = await fetch(CFG.api, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body: JSON.stringify(Object.assign({code: s.code, name: s.name}, body))}); }
    catch (e) { throw {code: 'offline'}; }
    let j; try { j = await r.json(); } catch (e) { throw {code: 'upstream_error'}; }
    if (j.error) throw {code: j.error};
    return j;
  }
  const packOk = p => p && p.app === 'nnaio' && Array.isArray(p.guides) && p.shots;
  async function syncPack() {
    if (!session() || syncing) return syncing;
    syncing = (async () => {
      try {
        const r = await post({op: 'iopack', have: PACK ? PACK.ver : ''});
        packState = 'ok';
        if (r.same) return;
        let p = null; try { p = JSON.parse(r.text); } catch (e) {}
        if (!packOk(p)) { packState = 'bad_pack'; return; }
        const had = !!PACK; PACK = p; await DB.set('pack', p).catch(() => {});
        toast(had ? 'Guides updated' : 'Guides ready, also offline'); render();
      } catch (e) {
        packState = e.code || 'offline';
        if (e.code === 'unauthorized') save('nnaio.session', null);
        if (!PACK) render();
      } finally { syncing = null; }
    })();
    return syncing;
  }

  /* ---------- small UI helpers ---------- */
  let toastT = 0;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2600); }
  function sheet(html, after) {
    const el = $('#sheet'); el.classList.toggle('swap', !el.hidden); el.innerHTML = `<div class="box" role="dialog" aria-modal="true">${html}</div>`; el.hidden = false;
    el.onclick = e => { if (e.target === el) closeSheet(); };
    if (after) after(el); return el;
  }
  /* iPhone feel: closing slides the box down on a copy, so #sheet is empty at once (code that closes one box and opens the next keeps working) */
  const reducedMotion = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function closeSheet() {
    const el = $('#sheet'), box = $('.box', el);
    if (!el.hidden && box && !reducedMotion()) {
      const g = el.cloneNode(true), cb = $('.box', g), cur = box.style.transform;
      g.removeAttribute('id'); g.className = 'sheet sheet-ghost'; g.setAttribute('aria-hidden', 'true'); g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
      cb.classList.remove('dragging', 'snap'); cb.style.transform = '';
      document.body.appendChild(g); cb.scrollTop = box.scrollTop;
      if (cur) { cb.style.animation = 'none'; cb.style.transform = cur; void cb.offsetWidth; cb.style.transition = 'transform .3s cubic-bezier(.32,.72,0,1)'; cb.style.transform = 'translate3d(0,105%,0)'; }
      setTimeout(() => g.remove(), 360);
    }
    el.hidden = true; el.innerHTML = ''; el.style.backgroundColor = ''; el.classList.remove('swap');
  }
  /* swipe the box down to close it: phone width, from the top of the box, only on boxes a tap outside also closes; once something is typed it only stretches */
  let SW = null;
  document.addEventListener('touchstart', ev => {
    SW = null;
    const el = $('#sheet'), box = ev.target.closest && ev.target.closest('#sheet > .box');
    if (!box || !el.onclick || ev.touches.length > 1 || innerWidth >= 760) return;
    if (ev.target.closest('input, textarea, select, .tray') || box.scrollTop > 0) return;
    SW = {box, y: ev.touches[0].clientY, x: ev.touches[0].clientX, t: Date.now(), dy: 0, on: false};
  }, {passive: true});
  document.addEventListener('touchmove', ev => {
    if (!SW) return;
    const dy = ev.touches[0].clientY - SW.y, dx = ev.touches[0].clientX - SW.x;
    if (!SW.on) {
      if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return;
      if (dy <= 0 || Math.abs(dx) > Math.abs(dy) || SW.box.scrollTop > 0) { SW = null; return; }
      SW.on = true; SW.box.classList.remove('snap'); SW.box.classList.add('dragging');
    }
    if (ev.cancelable) ev.preventDefault();
    SW.dy = Math.max(0, dy); if (SW.box.classList.contains('dirty')) SW.dy = Math.pow(SW.dy, .75);
    SW.box.style.transform = 'translate3d(0,' + SW.dy + 'px,0)';
    const el = $('#sheet'); el.style.transition = 'none'; el.style.backgroundColor = 'rgba(11,12,16,' + (.55 * Math.max(.15, 1 - SW.dy / (SW.box.offsetHeight || 600))).toFixed(3) + ')';
  }, {passive: false});
  function swipeEnd() {
    if (!SW) return; const s = SW; SW = null; if (!s.on) return;
    const v = s.dy / Math.max(1, Date.now() - s.t), box = s.box, el = $('#sheet');
    box.classList.remove('dragging');
    if (!box.classList.contains('dirty') && el.onclick && (s.dy > Math.min(140, box.offsetHeight * .3) || (v > .5 && s.dy > 30))) return closeSheet();
    el.style.transition = 'background-color .3s'; el.style.backgroundColor = '';
    box.classList.add('snap'); box.style.transform = '';
    setTimeout(() => box.classList.remove('snap'), 460);
  }
  document.addEventListener('touchend', swipeEnd); document.addEventListener('touchcancel', swipeEnd);
  document.addEventListener('input', ev => { const box = ev.target.closest && ev.target.closest('#sheet > .box'); if (box && /INPUT|TEXTAREA/.test(ev.target.tagName) && ev.target.type !== 'checkbox' && ev.target.type !== 'radio') box.classList.add('dirty'); });
  document.addEventListener('touchstart', () => {}, {passive: true});   // lets iPhone show :active (the press-down look)
  const shotSrc = id => PACK && PACK.shots[id] ? 'data:image/jpeg;base64,' + PACK.shots[id] : '';
  function openViewer(id, caption) {
    const v = $('#viewer');
    v.innerHTML = `<div class="vt"><span>${esc(caption || 'Pinch or scroll to look around')}</span><button class="btn sm" data-fit>Fit</button><button class="btn sm primary" data-x>Close</button></div><div class="vs"><img alt="" src="${shotSrc(id)}"></div>`;
    v.hidden = false; v.classList.remove('fit');
    $('[data-x]', v).onclick = () => { v.hidden = true; v.innerHTML = ''; };
    $('[data-fit]', v).onclick = e => { v.classList.toggle('fit'); e.target.textContent = v.classList.contains('fit') ? 'Zoom' : 'Fit'; };
  }
  const pathHtml = p => p && p.length ? `<div class="path">${p.map(esc).map(x => `<span>${x}</span>`).join('<i>›</i>')}</div>` : '';

  /* ---------- routing: #/  #/g/<id>  #/ask  #/all ---------- */
  let current = {q: '', turns: []}; // this chat only lives in memory: refresh = fresh start
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }
  /* iPhone feel: a deeper page pushes in from the right, going back slides it away, same-level pages fade (View Transitions; instant without them) */
  let lastHash = location.hash || '#/';
  const depth = h => h.startsWith('#/g/') ? 3 : h.startsWith('#/c/') ? 1 : (h === '#/' || h === '' || h === '#') ? 0 : 2;
  addEventListener('hashchange', () => {
    const from = lastHash, to = location.hash || '#/'; lastHash = to;
    const a = depth(from), b = depth(to), kind = from === to ? '' : b > a ? 'push' : b < a ? 'back' : 'fade';
    withMotion(kind, () => { render(); scrollTo(0, 0); });
  });
  function withMotion(kind, fn) {
    if (!document.startViewTransition || reducedMotion() || document.hidden || !kind) return fn();
    const de = document.documentElement; de.dataset.nav = kind;
    try {
      const vt = document.startViewTransition(fn);
      vt.ready.catch(() => {}); vt.updateCallbackDone.catch(() => {});
      vt.finished.then(() => { if (de.dataset.nav === kind) delete de.dataset.nav; }, () => { delete de.dataset.nav; });
    } catch (e) { delete de.dataset.nav; fn(); }
  }

  function bar(title, sub, back) {
    return `<header class="bar">${back ? `<button class="ib" data-back aria-label="Back">${ICON.back}</button>` : ''}
      <img class="mark" src="img/mark-white.png" alt="REDEFINE" width="21" height="24"><div class="brand"><b>${esc(title)}</b><span>${esc(sub)}</span></div>
      ${back ? `<button class="ib" data-home aria-label="Home">${ICON.home}</button>` : `<button class="ib" data-menu aria-label="More">${ICON.more}</button>`}</header>`;
  }
  function wireBar(root) {
    const b = $('[data-back]', root); if (b) b.onclick = () => history.length > 1 ? history.back() : go('#/');
    const h = $('[data-home]', root); if (h) h.onclick = () => go('#/');
    const m = $('[data-menu]', root); if (m) m.onclick = menu;
  }

  function render() {
    const app = $('#app'), h = location.hash || '#/';
    const keep = {q: ($('#q') || {}).value, fq: ($('#fq') || {}).value}; // typed text survives a redraw (e.g. after adding a photo)
    if (h.startsWith('#/g/')) app.innerHTML = guideView(decodeURIComponent(h.slice(4)));
    else if (h === '#/ask' && (current.turns || []).length) app.innerHTML = askView();
    else if (h === '#/ask') { history.replaceState(null, '', '#/'); app.innerHTML = homeView(); } // chat is gone after a refresh: start fresh
    else if (h === '#/all') app.innerHTML = allView();
    else if (h === '#/clinics') app.innerHTML = clinicsView();
    else if (h.startsWith('#/c/') && CATS[h.slice(4)]) app.innerHTML = catView(h.slice(4));
    else app.innerHTML = homeView();
    wireBar(app); wire(app);
    for (const k of ['q', 'fq']) { const el = $('#' + k); if (el && keep[k]) el.value = keep[k]; }
    if (h === '#/ask' && current.scrollTo != null) { const el = $('#t' + current.scrollTo); current.scrollTo = null; if (el) setTimeout(() => el.scrollIntoView({block: 'start'}), 0); }
  }

  /* ---------- home ---------- */
  function homeView() {
    const g = PACK ? PACK.guides : [];
    const pop = POPULAR.map(id => g.find(x => x.id === id)).filter(Boolean);
    let status = '';
    if (!session()) status = `<div class="card signin"><img class="logo" src="img/logo.png" alt="REDEFINE" width="110" height="64"><h2>Get started</h2><p style="margin-bottom:12px">Sign in once with your REDEFINE login (phone + email + PIN) to download the ePartner guides. After that the guides work even without internet.</p><button class="btn primary block" data-signin>Sign in</button></div>`;
    else if (!PACK) status = packState && packState !== 'ok'
      ? `<div class="notice">${esc(PACK_MSG[packState] || PACK_MSG.offline)}</div><button class="btn block" data-retry style="margin-bottom:12px">Try again</button>`
      : `<div class="loading"><div class="spin"></div>Downloading the ePartner guides (about 2 MB)…</div>`;
    return bar('No Need Ask IO', 'REDEFINE · ask before you ask') + `<main class="wrap">
      <section class="ask">
        <h1>What do you need?</h1>
        <p>Pick a category below, or just ask. English, 中文 or BM.</p>
        <label for="q" class="muted" style="color:#CFC8B8;display:block;margin-bottom:6px">Ask anything</label>
        <textarea id="q" placeholder="e.g. How to check my commission?  /  客户想退保  /  SHP entry age?" maxlength="500"></textarea>
        ${attachBar('home')}
        <div class="row"><button class="btn primary block" data-ask>${draft.length ? 'Ask AI about this' : 'Show me how'}</button></div>
      </section>
      ${status}
      <div class="cats">${Object.keys(CATS).map(id => { const c = CATS[id]; return `<button class="cat cat-${id}" data-cat="${id}"><span class="ci">${CAT_ICON[id]}</span><b>${esc(c.title)}</b><span class="zh">${esc(c.zh)}</span><span class="cd">${esc(c.desc)}</span></button>`; }).join('')}</div>
      <img class="footlogo" src="img/logo.png" alt="REDEFINE" width="96" height="56">
      <p class="foot">Guides from ePartner, checked ${PACK ? esc(fmtDate(PACK.built)) : '9 Nov 2026'}. ePartner changes, so if a screen looks different, tell Kah Jian.<br>
      ${session() ? `<button data-menu2>Settings</button>` : ''}</p>
    </main>`;
  }
  /* one category: its own question box (the AI reads that part of the library first), tap-to-ask questions, its guides */
  function catView(id) {
    const c = CATS[id], g = PACK ? PACK.guides : [];
    const guides = (c.guides || []).map(x => g.find(y => y.id === x)).filter(Boolean);
    return bar(c.title, c.sub, true) + `<main class="wrap">
      <section class="ask" data-askcat="${id}">
        <div class="cathead"><span class="ci">${CAT_ICON[id]}</span><div><h1>${esc(c.title)}</h1><p>${esc(c.zh)} · ${esc(c.desc)}</p></div></div>
        <label for="q" class="muted" style="color:#CFC8B8;display:block;margin-bottom:6px">Your question</label>
        <textarea id="q" placeholder="${esc(c.ph)}" maxlength="500"></textarea>
        ${attachBar('home')}
        <div class="row"><button class="btn primary block" data-ask>${id === 'epartner' && !draft.length ? 'Show me how' : 'Ask'}</button></div>
      </section>
      ${!session() ? `<div class="card signin"><h2>Sign in first</h2><p style="margin-bottom:12px">Sign in with your REDEFINE login to use the guides and the AI.</p><button class="btn primary block" data-signin>Sign in</button></div>` : ''}
      ${c.clinic ? `<button class="bigaction" data-clinics>${ICON.pin}<span><b>Find nearest panel clinic</b><small>For the client's medical check-up: GPS or postcode, filtered by the test needed</small></span>${ICON.chev}</button>` : ''}
      ${c.chips.length ? `<h2 class="sec">Tap a question</h2><div class="qchips">${c.chips.map(q => `<button class="qchip" data-cq="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}
      ${guides.length ? `<h2 class="sec">${id === 'epartner' ? `The ${guides.length} questions agents ask most` : 'Step-by-step guides'}</h2>${guides.map((x, i) => item(x, i + 1)).join('')}` : ''}
      ${id === 'epartner' && g.length ? `<button class="btn block" data-all style="margin-top:4px">See all ${g.length} guides</button>` : ''}
      <p class="src" style="margin-top:14px">Answers come from GE's own documents (${esc(c.src)} first), with the document name and date. Always confirm with the latest PDF on ePartner.</p>
    </main>`;
  }
  const fmtDate = iso => { try { return new Date(iso).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}); } catch (e) { return ''; } };
  const item = (g, n) => `<button class="item" data-g="${g.id}"><span class="n">${n}</span><div class="t"><b>${esc(g.title)}</b><span>${esc(g.zh || '')}${g.ms ? ' · ' + esc(g.ms) : ''}</span></div>${ICON.chev}</button>`;
  const PACK_MSG = {
    no_pack: 'The team server has no guides yet. Kah Jian needs to upload them once (Settings → Owner: upload guides).',
    invalid_request: 'The team server needs its update before it can share the guides. Tell Kah Jian.',
    bad_pack: 'The guides file on the team server could not be read. Tell Kah Jian.',
    unauthorized: 'Your team code was not accepted. Please sign in again.',
    offline: 'Could not reach the team server. Check your internet and try again.'
  };

  function allView() {
    const g = PACK ? PACK.guides : [];
    return bar('All guides', `${g.length} ePartner how-tos`, true) + `<main class="wrap">${g.map((x, i) => item(x, i + 1)).join('') || '<p class="empty">Sign in first to download the guides.</p>'}</main>`;
  }

  /* ---------- a guide with screenshots ---------- */
  function guideView(id, opts) {
    opts = opts || {};
    const g = PACK && PACK.guides.find(x => x.id === id);
    if (!g) return bar('Guide', '', true) + `<main class="wrap"><p class="empty">This guide is not on this phone yet. Go back and sign in to download the guides.</p></main>`;
    const asked = current.q && current.matched === id ? current.q : '';
    return (opts.inline ? '' : bar('No Need Ask IO', 'Step by step', true)) + `<main class="${opts.inline ? '' : 'wrap'}">
      ${asked ? `<div class="youasked">You asked: <b>${esc(asked)}</b></div>` : ''}
      <div class="head"><div class="kicker">${ICON.spark} ${opts.inline ? 'Screenshots for this' : 'How to do it yourself'}</div><h1>${esc(g.title)}</h1>${g.zh ? `<p class="sub">${esc(g.zh)} · ${esc(g.ms || '')}</p>` : ''}</div>
      ${g.id === 'panel' && !opts.inline ? `<button class="btn primary block" data-clinics style="margin-bottom:12px">${ICON.pin} Find the 5 nearest to the customer</button>` : ''}
      ${g.steps.map((s, i) => `<article class="step"><div class="top"><span class="num">${i + 1}</span><div class="txt">${esc(s.t)}${pathHtml(s.path)}</div></div>
        ${s.shot && shotSrc(s.shot) ? `<button class="shot" data-shot="${s.shot}" data-cap="Step ${i + 1}" aria-label="Open screenshot for step ${i + 1}"><img loading="lazy" alt="ePartner screenshot for step ${i + 1}, red box shows where to tap" src="${shotSrc(s.shot)}"><span class="zoom">Tap to zoom</span></button>` : ''}</article>`).join('')}
      ${g.tips && g.tips.length ? `<div class="tips"><h3>Good to know</h3><ul>${g.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
      ${opts.inline ? '' : `<p class="src">Source: ${esc(g.src || 'ePartner Study Pack')} · screenshots 9 Nov 2026. Red boxes show where to tap.</p>
      <div class="row" style="margin-bottom:10px"><a class="btn dark" href="${CFG.epartner}" target="_blank" rel="noopener">Open ePartner</a><button class="btn" data-copy="${g.id}">Copy steps</button></div>
      ${asked ? `<button class="btn block" data-ai>${ICON.spark} Not what I asked, ask AI</button><div data-from="${g.id}" style="margin-top:12px">${composer()}</div>` : `<button class="btn block" data-followup="${g.id}">${ICON.spark} Ask another question</button>`}
      ${helpBox()}`}
    </main>`;
  }
  const helpBox = () => `<div class="help"><b>Still stuck after trying?</b><p>Send a written query through <a href="#/g/icm">ICM</a> (reply in 3 working days) or call Agent Careline <a href="tel:0342598111">03-4259 8111</a>. Then tell your IO what you already tried.</p></div>`;
  function copyText(g) {
    return `*${g.title}*\n` + g.steps.map((s, i) => `${i + 1}. ${s.t}`).join('\n') + (g.tips && g.tips.length ? `\n\nTips:\n- ` + g.tips.join('\n- ') : '') + `\n\n(from No Need Ask IO)`;
  }

  /* ---------- ask flow ---------- */
  /* client details check before anything is sent; field = the textarea to put the question back in */
  function cleanFirst(q, field, then) {
    const pd = M.personalData(q);
    if (!pd.length) return then(q);
    sheet(`<h3>Remove client details first</h3><p>Your question has what looks like ${esc(pd.join(', '))}. Client details should never be typed into this app. The steps are the same for every client.</p>
      <div class="cmp">${esc(M.stripPersonal(q))}</div>
      <div class="row"><button class="btn" data-x>Edit my question</button><button class="btn primary" data-ok>Use this version</button></div>`, el => {
      $('[data-x]', el).onclick = () => { closeSheet(); const t = $(field); if (t) { t.value = q; t.focus(); } };
      $('[data-ok]', el).onclick = () => { closeSheet(); then(M.stripPersonal(q)); };
    });
  }
  function ask(q, cat) {
    q = String(q || '').trim(); cat = CATS[cat] ? cat : '';
    if (q.length < 3 && draft.length) q = 'What does this show, and what should I do next?';
    if (q.length < 3) { toast('Type your question first'); return; }
    // "nearest panel clinic" / "klinik panel terdekat" / "最近的panel诊所" -> the clinic finder
    if (!draft.length && /(panel|klinik|clinic|诊所|医务所|medical check|check.?up|体检)/i.test(q) && /(near|nearest|dekat|terdekat|berhampiran|最近|附近|靠近|around)/i.test(q)) { go('#/clinics'); return; }
    cleanFirst(q, '#q', q => {
      current = {q, turns: [], att: draft, cat}; draft = [];
      // with photos or a PDF the AI has to read them, so skip the instant guides;
      // Underwriting / Customer service / Product questions go to the AI, which reads that part of the library first
      if (!PACK || current.att.length || (cat && cat !== 'epartner')) { startAI(); return; }
      const b = M.best(q, PACK.guides, PACK.syn);
      current.match = b;
      if (b.confident) { current.matched = b.top.guide.id; go('#/g/' + b.top.guide.id); return; }
      startAI();
    });
  }
  /* the first question goes to the AI (no guide matched, or "not what I asked") */
  function startAI() { current.matched = null; current.turns = [{q: current.q}]; askAI(0); }

  /* chat: follow-up questions always go to the AI, with the last few turns so it knows what "that" means */
  const MAX_TURNS = 8;
  function followUp(q2, fromGuide) {
    q2 = String(q2 || '').trim();
    if (q2.length < 2 && (current.att || []).length) q2 = 'Please look at what I attached.';
    if (q2.length < 2) { toast('Type your follow-up first'); return; }
    if (current.turns.some(t => t.busy)) return;
    cleanFirst(q2, '#fq', q2 => {
      if (fromGuide) current.turns = [{q: current.q, guide: fromGuide}];
      current.turns.push({q: q2});
      askAI(current.turns.length - 1);
    });
  }
  function turnSummary(t) {
    if (t.guide) { const g = PACK && PACK.guides.find(x => x.id === t.guide); return g ? `Showed the step-by-step guide "${g.title}": ` + g.steps.map((s, i) => `${i + 1}. ${s.t}`).join(' ') : ''; }
    const a = t.ai; if (!a) return '';
    if (a.kind === 'clarify') return 'Asked the agent first: ' + (a.question || '') + (a.options && a.options.length ? ' (options: ' + a.options.map(o => o.label || o).join(' / ') + ')' : '');
    return [a.title, a.answer].concat((a.steps || []).map((s, i) => `${i + 1}. ${s.t || s.text || ''}`)).filter(Boolean).join(' ');
  }
  async function askAI(i) {
    const cur = current, t = cur.turns[i]; if (!t || t.busy) return;
    t.ai = null; t.err = null;
    if (!session()) { t.err = 'unauthorized'; if (location.hash !== '#/ask') go('#/ask'); else render(); return; }
    t.busy = true; cur.scrollTo = i;
    if (location.hash !== '#/ask') go('#/ask'); else render();
    // earlier questions that failed still count as context ("how about SRM?" needs the question before it)
    const history = cur.turns.slice(0, i).slice(-4).map(x => ({q: x.q, a: (turnSummary(x) || '(no answer was shown)').slice(0, 1500)}));
    const body = Object.assign({op: 'ioask', question: t.q}, history.length ? {history} : {}, attPayload(cur.att || []), t.stage ? {stage: t.stage} : {}, cur.cat ? {cat: cur.cat} : {});
    t.att = (cur.att || []).length;
    try {
      let r;
      try { r = await post(body); }
      catch (e) { if (e.code !== 'upstream_error') throw e; r = await post(body); } // one quiet retry for a server hiccup
      if (r.clarify) { // the server asks first (e.g. in force or not) - no AI answer yet
        t.ai = {kind: 'clarify', server: true, question: r.clarify.question, why: r.clarify.why, options: r.clarify.options || [], srcList: []};
        return;
      }
      let a; try { a = parseJSON(r.text); } catch (e) { throw {code: 'invalid_json'}; }
      a.srcList = r.sources || [];
      if (a.kind === 'clarify') a.options = (Array.isArray(a.options) ? a.options : []).filter(o => typeof o === 'string' && o.trim()).slice(0, 4);
      a.stageUsed = r.stage || (a.stage === 'unclear' ? 'unclear' : ''); // in force (CS Manual) or before in force (Field Underwriting Guide)
      t.ai = a;
    } catch (e) { t.err = e.code || 'upstream_error'; }
    finally { t.busy = false; if (current === cur && location.hash === '#/ask') { cur.scrollTo = i; render(); } }
  }
  function parseJSON(text) {
    const fence = String(text).match(/```(?:json)?\s*([\s\S]*?)```/), a = text.indexOf('{'), b = text.lastIndexOf('}');
    for (const t of [text, fence && fence[1], a >= 0 && b > a && text.slice(a, b + 1)]) { if (!t) continue; try { return JSON.parse(t); } catch (e) {} }
    throw new Error('bad json');
  }
  const AI_ERR = {
    offline: 'No internet right now, so the AI can\'t answer. The guides below still work offline.',
    unauthorized: 'Sign in with the team code to ask the AI.',
    daily_limit: 'The team has used today\'s AI limit. Try the guides below, or ask again tomorrow.',
    no_credit: 'The AI account is out of credit. Tell Kah Jian.', bad_api_key: 'The AI key on the team server is not working. Tell Kah Jian.',
    no_pack: 'The ePartner library is not on the team server yet. Tell Kah Jian.',
    invalid_request: 'The team server needs its update before it can answer questions. Tell Kah Jian.',
    rate_limited: 'The AI is busy. Wait a minute and try again.', invalid_json: 'The AI answer came back garbled. Try asking again.'
  };
  function askView() {
    const turns = current.turns || [];
    if (!turns.length) return bar('No Need Ask IO', '', true) + `<main class="wrap"><p class="empty">Ask a question on the home screen.</p></main>`;
    const busy = turns.some(t => t.busy), last = turns[turns.length - 1];
    const html = turns.map((t, i) => {
      let body = '';
      if (t.guide) { const g = PACK && PACK.guides.find(x => x.id === t.guide); body = g ? `<button class="item" data-g="${g.id}"><span class="n">${ICON.spark}</span><div class="t"><b>${esc(g.title)}</b><span>Step-by-step guide with screenshots</span></div>${ICON.chev}</button>` : ''; }
      else if (t.busy) body = t.att
        ? `<div class="loading"><div class="spin"></div><b style="color:var(--text)">Reading what you attached…</b>And checking GE's guides and manuals. Usually 20 to 60 seconds.</div>`
        : `<div class="loading"><div class="spin"></div><b style="color:var(--text)">Searching the ePartner library…</b>Checking GE's guides and manuals. Usually 10 to 30 seconds.</div>`;
      else if (t.err) body = `<div class="notice">${esc(t.err === 'invalid_request' && t.att ? 'The photos or PDF were too big for one question. Remove some pages and try again.' : AI_ERR[t.err] || 'Something went wrong on the team server. Try again in a moment.')}</div>
        ${t.err === 'unauthorized' ? '<button class="btn primary block" data-signin style="margin-bottom:12px">Sign in</button>' : `<button class="btn block" data-ai="${i}" style="margin-bottom:12px">Try again</button>`}`;
      else if (t.ai) body = answerHtml(t.ai, i);
      return `<section class="turn" id="t${i}"><div class="youasked${i ? ' fu' : ''}">${i ? 'Follow-up' : 'You asked'}: <b>${esc(t.q)}</b>${t.att ? `<span class="attn">${ICON.clip} with ${attLabel(t.att)}</span>` : ''}</div>${body}</section>`;
    }).join('');
    const b = current.match, first = turns[0];
    const others = turns.length === 1 && b && b.others ? b.others.filter(r => !(first.ai && r.guide.id === first.ai.guide)) : [];
    const sugg = !busy && others.length ? `<h2 class="sec">Other guides that may help</h2>${others.map((r, i) => item(r.guide, i + 1)).join('')}` : '';
    const box = busy || last.err === 'unauthorized' ? '' : turns.length >= MAX_TURNS
      ? `<div class="notice">This chat is getting long. Start a new question so the AI stays accurate.</div><button class="btn primary block" data-new style="margin-bottom:12px">New question</button>`
      : composer();
    const catName = current.cat && CATS[current.cat] ? CATS[current.cat].title : 'No Need Ask IO';
    return bar(catName, turns.length > 1 ? `Chat · ${turns.length} questions` : 'Answer', true) + `<main class="wrap">${html}${box}${sugg}${busy ? '' : helpBox()}</main>`;
  }
  const composer = () => `<div class="follow"><label for="fq">Ask a follow-up</label>
    <textarea id="fq" maxlength="500" placeholder="e.g. How about for SRM?  /  那个表格在哪里？  /  Kalau client bawah 16 tahun?"></textarea>
    ${attachBar('chat')}
    <div class="row"><button class="btn" data-new>New question</button><button class="btn primary" data-send>Send</button></div>
    <p class="muted">The AI remembers this chat${(current.att || []).length ? ' and what you attached' : ''}. Nothing is saved.</p></div>`;

  /* ---------- photos and PDFs (password PDFs open on the phone; only page images / text are sent, for this chat only) ---------- */
  const MAX_IMAGES = 8, MAX_DOC = 40000, PDF_PAGES_TEXT = 30;
  let draft = [], attachTo = 'home', attSeq = 0;
  const attList = where => where === 'chat' ? (current.att = current.att || []) : draft;
  const imgCount = list => list.reduce((n, x) => n + x.imgs.length, 0);
  const attLabel = n => `${n} attachment${n === 1 ? '' : 's'}`;
  function attachBar(where) {
    const list = attList(where), dark = where === 'home';
    return `<div class="attach${dark ? ' dark' : ''}">
      <div class="row"><button class="btn sm" data-cam="${where}">${ICON.cam} Take photo</button><button class="btn sm" data-up="${where}">${ICON.clip} Photo / PDF</button></div>
      ${list.length ? `<div class="tray">${list.map(x => `<div class="att">${x.thumb ? `<img alt="" src="${x.thumb}">` : `<span class="pdf">PDF</span>`}
        <span class="an">${esc(x.label)}</span><button class="rm" data-rm="${where}:${x.id}" aria-label="Remove ${esc(x.label)}">✕</button></div>`).join('')}</div>
        <p class="anote">Sent to the team AI for this chat only, never saved. Cover the client's name and IC if you can.</p>` : ''}
    </div>`;
  }
  function attPayload(list) {
    if (!list.length) return {};
    const images = list.flatMap(x => x.imgs).slice(0, MAX_IMAGES);
    const doc = list.filter(x => x.text).map(x => `[${x.name}]\n${x.text}`).join('\n\n').slice(0, MAX_DOC);
    return Object.assign({images}, doc ? {doc} : {});
  }
  function pickFiles(where, camera) { attachTo = where; const inp = $(camera ? '#fCam' : '#fUp'); inp.value = ''; inp.click(); }
  async function toJpeg(src, maxSide, q) { // src: Blob or canvas
    let cv = src;
    if (!(src instanceof HTMLCanvasElement)) {
      const bmp = await createImageBitmap(src), k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
      cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bmp, 0, 0, cv.width, cv.height);
    } else if (Math.max(cv.width, cv.height) > maxSide) {
      const k = maxSide / Math.max(cv.width, cv.height), c2 = document.createElement('canvas'); c2.width = Math.round(cv.width * k); c2.height = Math.round(cv.height * k);
      c2.getContext('2d').drawImage(cv, 0, 0, c2.width, c2.height); cv = c2;
    }
    return cv.toDataURL('image/jpeg', q || 0.85);
  }
  const loadScript = src => new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => bad(new Error(src)); document.head.appendChild(s); });
  async function pdfLib() { if (!window.pdfjsLib) { await loadScript('vendor/pdf.min.js'); window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js'; } return window.pdfjsLib; }
  function openPdf(file, buf) {
    return pdfLib().then(lib => new Promise((ok, bad) => {
      const task = lib.getDocument({data: buf});
      task.onPassword = (update, reason) => {
        sheet(`<h3>${reason === 2 ? 'Wrong password, try again' : 'This PDF has a password'}</h3><p>${esc(file.name)}</p>
          <div class="f"><label for="pw">PDF password</label><input id="pw" type="password" autocomplete="off" inputmode="text"></div>
          <p class="muted" style="margin-bottom:10px">Used once on this phone to open the file. Not saved, not sent.</p>
          <div class="row"><button class="btn" data-x>Skip this PDF</button><button class="btn primary" data-ok>Open</button></div>`, s => {
          const pw = $('#pw', s); setTimeout(() => pw.focus(), 50);
          $('[data-x]', s).onclick = () => { closeSheet(); task.destroy(); bad({code: 'cancelled'}); };
          const go = () => { const v = pw.value; busySheet('Opening the PDF…'); update(v); };
          $('[data-ok]', s).onclick = go; pw.onkeydown = e => { if (e.key === 'Enter') go(); };
          s.onclick = null; // only the buttons close this one
        });
      };
      task.promise.then(ok, e => bad({code: e && e.code === 'cancelled' ? 'cancelled' : 'bad_pdf'}));
    }));
  }
  const busySheet = msg => { sheet(`<h3>${esc(msg)}</h3><div class="loading" style="padding:16px"><div class="spin"></div></div>`); $('#sheet').onclick = null; };
  /* real words, not the scrambled glyph codes some GE PDFs (e.g. MPOS) contain */
  function readable(text) {
    const t = text.replace(/\s+/g, ' ').trim(); if (t.length < 80) return false;
    const printable = (t.match(/[\x20-\x7e -ɏ一-鿿]/g) || []).length / t.length;
    const words = (t.toLowerCase().match(/\b(the|and|of|to|policy|premium|date|name|sum|plan|dan|yang|untuk|polisi)\b/g) || []).length;
    return printable > 0.95 && words >= 3;
  }
  async function readPdf(file, free) {
    const doc = await openPdf(file, new Uint8Array(await file.arrayBuffer()));
    try {
      busySheet('Reading the PDF on this phone…');
      const n = doc.numPages, pages = [];
      for (let i = 1; i <= Math.min(n, PDF_PAGES_TEXT); i++) {
        const c = await (await doc.getPage(i)).getTextContent();
        pages.push(c.items.map(it => it.str + (it.hasEOL ? '\n' : ' ')).join('').replace(/[ \t]+/g, ' ').trim());
      }
      const all = pages.map((p, i) => `--- page ${i + 1} ---\n${p}`).join('\n');
      const textOk = readable(all);
      // readable text is cheap and exact; scans and scrambled PDFs are sent as page pictures instead
      const want = textOk ? Math.min(1, free) : Math.min(n, free, 6), imgs = [];
      let thumb = '';
      for (let i = 1; i <= Math.max(want, 1); i++) {
        const page = await doc.getPage(i), v1 = page.getViewport({scale: 1}), v = page.getViewport({scale: Math.min(3, 1600 / Math.max(v1.width, v1.height))});
        const cv = document.createElement('canvas'); cv.width = Math.round(v.width); cv.height = Math.round(v.height);
        const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
        await page.render({canvasContext: g, viewport: v}).promise;
        if (i === 1) thumb = await toJpeg(cv, 160, 0.7);
        if (i <= want) imgs.push((await toJpeg(cv, 1600)).split(',')[1]);
      }
      const used = textOk ? `text of ${Math.min(n, PDF_PAGES_TEXT)} page${n === 1 ? '' : 's'}` : `${imgs.length} of ${n} page${n === 1 ? '' : 's'} as pictures`;
      return {kind: 'pdf', name: file.name, thumb, imgs, text: textOk ? all.slice(0, MAX_DOC) : '', label: `${file.name.replace(/\.pdf$/i, '')} · ${used}`, pages: n};
    } finally { doc.destroy(); }
  }
  async function intake(files) {
    const list = attList(attachTo), skipped = [];
    for (const f of files) {
      const free = MAX_IMAGES - imgCount(list), isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
      try {
        if (isPdf) {
          busySheet('Opening the PDF…');
          const it = await readPdf(f, free);
          if (!it.imgs.length && !it.text) { skipped.push(f.name + ' (no room left)'); continue; }
          list.push(Object.assign(it, {id: ++attSeq}));
        } else if (/^image\//.test(f.type) || /\.(jpe?g|png|heic|webp)$/i.test(f.name || '')) {
          if (free <= 0) { skipped.push(f.name || 'photo'); continue; }
          busySheet('Preparing the photo…');
          const full = await toJpeg(f, 1600);
          list.push({id: ++attSeq, kind: 'img', name: f.name || 'photo', thumb: await toJpeg(f, 160, 0.7), imgs: [full.split(',')[1]], text: '', label: f.name && !/^image\.\w+$/.test(f.name) ? f.name : 'Photo'});
        } else skipped.push(f.name + ' (not a photo or PDF)');
      } catch (e) {
        if (e && e.code === 'cancelled') continue;
        skipped.push(f.name + (e && e.code === 'bad_pdf' ? ' (could not open)' : ' (could not read)'));
      }
    }
    closeSheet(); render();
    if (skipped.length) sheet(`<h3>Some files were not added</h3><p>${skipped.map(esc).join('<br>')}</p><p class="muted" style="margin:8px 0 12px">Up to ${MAX_IMAGES} photos or PDF pages per chat.</p><button class="btn block" data-x>OK</button>`, s => { $('[data-x]', s).onclick = closeSheet; });
  }
  ['#fCam', '#fUp'].forEach(id => { const el = $(id); if (el) el.addEventListener('change', e => { const f = [...(e.target.files || [])]; e.target.value = ''; if (f.length) intake(f); }); });
  /* "before I answer..." - one question for the agent with tap-able replies (or they type more in the follow-up box) */
  function clarifyHtml(a, i) {
    const zh = /[㐀-鿿]/.test((current.turns[i] || {}).q || '');
    const SERVER_ZH = {'Is this policy already in force?': '这张保单已经生效了吗？', 'Already in force': '已经生效', 'Not in force yet / client still buying': '还没生效 / 客户还在考虑买'};
    const tr = s => zh && SERVER_ZH[s] ? SERVER_ZH[s] : s;
    const opts = (a.options || []).map((o, k) => `<button class="btn" data-clarify="${i}:${k}">${esc(tr(o.label || o))}</button>`).join('');
    return `<div class="head"><div class="kicker">${ICON.spark} ${zh ? '回答之前想先确认' : 'Before I answer'}</div><h1>${esc(a.server ? tr(a.question) : a.question || '')}</h1></div>
      ${a.why ? `<p class="muted" style="margin:-4px 0 10px">${zh ? '不同情况规则不一样：已生效看 Customer Service Manual，未生效看 Field Underwriting Guide。' : esc(a.why)}</p>` : ''}
      <div class="clarify">${opts}</div>
      <p class="muted" style="margin:8px 0 12px">${zh ? '或者在下面的追问框打更多细节。' : 'Or type more details in the follow-up box below.'}</p>`;
  }
  /* medical condition table from the Field Underwriting Guide: the same 4 columns as the guide */
  function condText(c) {
    if (!c || !c.name) return '';
    const l = xs => (xs || []).map(x => '- ' + x).join('\n');
    return `\n${c.name} (${c.page || 'FUG'})\nUnderwriting considerations:\n${l(c.considerations)}\nUnderwriting requirements:\n${l(c.requirements)}\nBest case: ${c.best}\nWorst case: ${c.worst}\n`;
  }
  function condHtml(c) {
    if (!c || !c.name) return '';
    const list = xs => (Array.isArray(xs) ? xs : []).filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('');
    return `<div class="cond"><div class="condname">${esc(c.name)}${c.page ? ` <span>${esc(c.page)}</span>` : ''}</div>
      <h4>Underwriting considerations</h4><ul>${list(c.considerations)}</ul>
      <h4>Underwriting requirements</h4><ul>${list(c.requirements)}</ul>
      <h4>Case scenario</h4><p class="best"><b>Best case:</b> ${esc(c.best || '-')}</p><p class="worst"><b>Worst case:</b> ${esc(c.worst || '-')}</p></div>`;
  }
  function answerHtml(a, i) {
    if (a.kind === 'clarify') return clarifyHtml(a, i);
    const nc = a.kind === 'not_covered';
    const conf = a.confidence === 'high' ? '<span class="pill ok">Found in ePartner documents</span>' : a.confidence === 'low' || nc ? '<span class="pill err">Not sure, please double-check</span>' : '<span class="pill warn">Check the source to be safe</span>';
    const g = a.guide && PACK && PACK.guides.find(x => x.id === a.guide);
    const steps = Array.isArray(a.steps) ? a.steps.filter(s => s && (s.t || s.text)) : [];
    const used = (a.sources || []).map(n => a.srcList[n - 1]).filter(Boolean);
    // which stage the answer assumed, with a one-tap switch (re-asks the same question for the other stage)
    const st = a.stageUsed;
    const stageBar = st === 'cs' ? `<div class="stage"><span>Answered for a policy <b>already in force</b> · Customer Service Manual</span><button class="btn sm" data-stage="${i}:nb">Not in force yet?</button></div>`
      : st === 'nb' ? `<div class="stage"><span>Answered for <b>before in force</b> (buying / new business) · Field Underwriting Guide</span><button class="btn sm" data-stage="${i}:cs">Already in force?</button></div>`
      : st === 'unclear' ? `<div class="stage"><span><b>Is this policy already in force?</b> The answer depends on it.</span><button class="btn sm" data-stage="${i}:cs">Yes, in force</button><button class="btn sm" data-stage="${i}:nb">No, before in force</button></div>` : '';
    return `<div class="head"><div class="kicker">${ICON.spark} AI answer from the ePartner library</div><h1>${esc(a.title || 'Answer')}</h1><p class="sub">${conf}</p></div>
      ${stageBar}
      <div class="answer ${nc ? 'nc' : ''}">${esc(a.answer || '')}</div>
      ${condHtml(a.condition)}
      ${steps.map((s, i) => `<article class="step"><div class="top"><span class="num">${i + 1}</span><div class="txt">${esc(s.t || s.text)}${pathHtml(s.path)}</div></div></article>`).join('')}
      ${a.notes && a.notes.length ? `<div class="tips"><h3>Good to know</h3><ul>${a.notes.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
      ${g ? `<div style="margin-top:6px">${guideView(g.id, {inline: true})}</div><button class="btn block" data-g="${g.id}" style="margin-bottom:12px">Open the full "${esc(g.title)}" guide</button>` : ''}
      ${used.length ? `<details class="sources"><summary>Where this comes from (${used.length})</summary><ul>${used.map(s => `<li>${esc(s.s)}: ${esc(s.h)}</li>`).join('')}</ul></details>` : ''}
      <p class="src">AI can make mistakes. For product rules and numbers, open the latest PDF on ePartner before telling a client.</p>
      <div class="row" style="margin-bottom:10px"><a class="btn dark" href="${CFG.epartner}" target="_blank" rel="noopener">Open ePartner</a><button class="btn" data-copyai="${i}">Copy answer</button></div>`;
  }

  /* ---------- nearest panel clinics (worked out on this phone; the location is never saved or sent) ---------- */
  const N = window.NNNear;
  let near = {need: ''}; // {at, label, rough, gps, need, busy, err}
  const FAC = {BC: 'Blood/urine', ECG3: 'ECG', CXR2: 'Chest X-ray', TMX2: 'Treadmill ECG', ULT2: 'Breast ultrasound', MM2: 'Mammogram', ECO2: 'Echo', LUF2: 'Lung function', KUB2: 'KUB X-ray', PAP2: 'Pap smear', LME: 'Long medical exam', MQ: 'Medical questionnaire', BPR2: '2 BP readings', ADS: "Doctor's statement", MAR2: 'Medical report', BQ: 'Breast questionnaire'};
  const facText = c => { const known = c.fac.filter(f => FAC[f]).map(f => FAC[f]), lab = c.fac.some(f => /^GE\d+$/.test(f)); return (c.full ? 'Full facility · ' : '') + known.join(', ') + (lab ? ', GE blood profiles (lab)' : ''); };
  const mapsDir = c => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(c.n + ', ' + c.a);
  const mapsFind = c => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(c.n + ', ' + c.a);
  const telOf = c => (String(c.t).split(/[\/,&]| or /i)[0].match(/[\d+]/g) || []).join('');
  function clinicsView() {
    const list = PACK && PACK.clinics;
    const head = bar('Nearest panel clinic', 'GE medical check-up', true);
    if (!list) return head + `<main class="wrap"><div class="notice">${PACK ? 'The clinic list arrives with the next guide update. Ask Kah Jian to upload the new guides.' : 'Sign in first to download the guides and the clinic list.'}</div>${PACK ? '' : '<button class="btn primary block" data-signin>Sign in</button>'}<button class="btn block" data-g="panel" style="margin-top:10px">How to search the list in ePartner</button></main>`;
    let body = '';
    if (near.busy) body = `<div class="loading"><div class="spin"></div><b style="color:var(--text)">Finding your location…</b>Allow location if your phone asks.</div>`;
    else if (near.err) body = `<div class="notice">${esc(near.err)}</div>`;
    else if (near.at) {
      let res = N.nearest(list, near.at, {need: near.need, n: 5});
      const all = res.length, local = res.length && res[0].km < 100 ? res.filter(r => r.km < 100) : res; res = local;
      const needLabel = (N.NEEDS.find(x => x.id === near.need) || {}).label;
      body = res.length ? `<h2 class="sec">${res.length === 5 ? '5 nearest' : res.length === 1 ? 'Nearest' : res.length + ' nearest'} to ${esc(near.label)}${near.need ? ' · ' + esc(needLabel) : ''}</h2>
        ${res.length < all ? `<p class="muted" style="margin:-4px 0 10px">Only ${res.length} clinic${res.length === 1 ? '' : 's'} within 100 km offer${res.length === 1 ? 's' : ''} this.</p>` : ''}
        ${near.rough ? '<p class="muted" style="margin:-4px 0 10px">That place is approximate, so distances are rough.</p>' : ''}
        ${res[0].km > 150 ? '<div class="notice">The nearest GE panel clinic is far from here. Check the location, or ask GE about reimbursement of medical fees.</div>' : ''}
        ${res.map((r, i) => clinicCard(r, i)).join('')}`
        : `<div class="notice">No clinic in the list offers that. Pick "Any check-up" and call the clinic to ask.</div>`;
    }
    // clinics whose name matches what was typed (e.g. "O2 Klinik", "Pan-Medic")
    const named = !near.busy && near.typed && (near.names || []).length ? (near.names || []) : [];
    if (named.length) body += `<h2 class="sec">Clinics named "${esc(near.typed)}"</h2>${named.map((c, i) => clinicCard({c, km: near.at ? N.km(near.at, [c.lat, c.lng]) : null}, i)).join('')}`;
    return head + `<main class="wrap">
      <section class="card nearbox">
        <h2>Where is the customer?</h2>
        <button class="btn primary block" data-gps>${ICON.pin} Use my current location</button>
        <div class="or"><span>or type it</span></div>
        <div class="row"><input id="where" type="text" inputmode="search" autocomplete="off" placeholder="Postcode, town or clinic name, e.g. 11900, Farlim, O2 Klinik" value="${esc(near.typed || '')}"><button class="btn" data-where>Find</button></div>
        <label for="need" class="lbl">The check-up needs</label>
        <select id="need">${N.NEEDS.map(x => `<option value="${x.id}"${x.id === near.need ? ' selected' : ''}>${esc(x.label)}</option>`).join('')}</select>
        <p class="anote">Worked out on this phone. The location is not saved or sent anywhere.</p>
      </section>
      ${body}
      <p class="src">Straight-line distance${near.at ? ', so the drive may be longer' : ''}. Always call the clinic to confirm the doctor and the test are available before booking. List: ${esc(PACK.clinicsSource || 'GE New Business Panel Clinic Listing')}</p>
      <button class="btn block" data-g="panel" style="margin-bottom:14px">How to check the full list in ePartner</button>
    </main>`;
  }
  function clinicCard(r, i) {
    const c = r.c, has = r.km != null, d = !has ? '' : r.km < 0.1 ? 'under 100 m' : r.km < 1 ? Math.round(r.km * 1000 / 50) * 50 + ' m' : (r.km < 10 ? r.km.toFixed(1) : Math.round(r.km)) + ' km';
    const exact = c.how === 'name' || c.how === 'street', tel = telOf(c), where = [c.ar, c.st].filter((x, k, a) => x && a.indexOf(x) === k).join(', ');
    const dist = !has ? esc(where) : (!exact && r.km < 0.5 ? 'in the same postcode area' : (r.km < 0.1 ? '' : 'about ') + d) + (exact ? '' : ' <i>(clinic placed by postcode, roughly)</i>');
    return `<article class="clinic"><div class="top"><span class="num">${i + 1}</span><div class="txt"><b>${esc(c.n)}</b>
        <span class="km">${dist}</span>${has && where ? `<span class="meta" style="display:block">${esc(where)}</span>` : ''}</div></div>
      <p>${esc(c.a)}</p>
      <p class="meta">${c.h ? `Hours ${esc(c.h)}` : 'Hours not listed'} · Tel ${esc(c.t || '-')}</p>
      <p class="meta">${esc(facText(c))}</p>
      <div class="row3"><a class="btn dark" href="${mapsDir(c)}" target="_blank" rel="noopener">Directions</a>${tel ? `<a class="btn" href="tel:${tel}">Call</a>` : ''}<button class="btn" data-copyc="${esc(c.id)}">Copy for client</button></div>
    </article>`;
  }
  function locate() {
    if (!navigator.geolocation) { near = Object.assign(near, {err: 'This phone can\'t share its location here. Type a postcode or town instead.', at: null}); render(); return; }
    near = Object.assign(near, {busy: true, err: null}); render();
    navigator.geolocation.getCurrentPosition(p => {
      near = Object.assign(near, {busy: false, at: [p.coords.latitude, p.coords.longitude], label: 'your location', rough: p.coords.accuracy > 2000, typed: ''}); render();
    }, e => {
      near = Object.assign(near, {busy: false, at: null, err: e.code === 1 ? 'Location is switched off for this app. Type a postcode or town instead, or allow location in your phone settings.' : 'Couldn\'t get your location just now. Type a postcode or town instead.'}); render();
    }, {enableHighAccuracy: true, timeout: 15000, maximumAge: 60000});
  }
  function findTyped(text) {
    text = String(text || '').trim(); if (!text) { toast('Type a postcode, town or clinic name'); return; }
    const p = N.place(text, PACK.geo, PACK.clinics), names = N.byName(text, PACK.clinics, 8);
    near = Object.assign(near, {names, typed: text}, p ? {at: p.at, label: p.label, rough: !!p.rough, err: null}
      : {at: null, err: names.length ? null : `Couldn't find "${text}". Try the 5-digit postcode, a town, or part of the clinic name.`});
    render();
  }

  /* ---------- events ---------- */
  function wire(root) {
    $$('[data-g]', root).forEach(b => b.onclick = () => { current.matched = null; go('#/g/' + b.dataset.g); });
    $$('[data-clinics]', root).forEach(b => b.onclick = () => go('#/clinics'));
    const gps = $('[data-gps]', root); if (gps) gps.onclick = locate;
    const where = $('#where', root), fw = $('[data-where]', root);
    if (where && fw) { fw.onclick = () => findTyped(where.value); where.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); findTyped(where.value); } }; }
    const need = $('#need', root); if (need) need.onchange = () => { near.need = need.value; render(); };
    $$('[data-copyc]', root).forEach(b => b.onclick = () => {
      const c = PACK.clinics.find(x => x.id === b.dataset.copyc); if (!c) return;
      copy(`*Medical check-up clinic (Great Eastern panel)*\n${c.n}\n${c.a}\nTel: ${c.t || '-'}\nHours: ${c.h || 'please call to check'}\nMap: ${mapsFind(c)}\n\nPlease call the clinic before you go.`);
    });
    $$('[data-cam]', root).forEach(b => b.onclick = () => pickFiles(b.dataset.cam, true));
    $$('[data-up]', root).forEach(b => b.onclick = () => pickFiles(b.dataset.up, false));
    $$('[data-rm]', root).forEach(b => b.onclick = () => {
      const [where, id] = b.dataset.rm.split(':'), list = attList(where), k = list.findIndex(x => String(x.id) === id);
      if (k >= 0) list.splice(k, 1); render();
    });
    const askBtn = $('[data-ask]', root), q = $('#q', root), askSec = $('[data-askcat]', root), askCat = askSec ? askSec.dataset.askcat : '';
    if (askBtn) askBtn.onclick = () => ask(q.value, askCat);
    if (q) q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(q.value, askCat); } };
    $$('[data-cat]', root).forEach(b => b.onclick = () => go('#/c/' + b.dataset.cat));
    $$('[data-cq]', root).forEach(b => b.onclick = () => ask(catQ(askCat, b.dataset.cq), askCat));
    $$('[data-ai]', root).forEach(b => b.onclick = () => { if (b.dataset.ai === '') startAI(); else askAI(+b.dataset.ai); });
    $$('[data-clarify]', root).forEach(b => b.onclick = () => {
      const [i, k] = b.dataset.clarify.split(':').map(Number), t = current.turns[i], a = t && t.ai; if (!a || t.busy) return;
      const o = a.options[k];
      if (a.server && o && o.stage) { t.stage = o.stage; askAI(i); } // same question, now with the stage the agent chose
      else if (o) followUp(String(o.label || o)); // the AI's question: the reply goes in as a follow-up, so it sees both
    });
    $$('[data-stage]', root).forEach(b => b.onclick = () => { const [i, s] = b.dataset.stage.split(':'); const t = current.turns[+i]; if (!t || t.busy) return; t.stage = s; askAI(+i); });
    $$('[data-followup]', root).forEach(b => b.onclick = () => go('#/'));
    $$('[data-new]', root).forEach(b => b.onclick = () => { const back = current.cat ? '#/c/' + current.cat : '#/'; current = {q: '', turns: []}; go(back); setTimeout(() => { const t = $('#q'); if (t) t.focus(); }, 50); });
    const fq = $('#fq', root), send = $('[data-send]', root);
    if (fq && send) {
      const from = root.querySelector('[data-from]'), fire = () => followUp(fq.value, from ? from.dataset.from : null);
      send.onclick = fire;
      fq.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); fire(); } };
    }
    $$('[data-shot]', root).forEach(b => b.onclick = () => openViewer(b.dataset.shot, b.dataset.cap));
    $$('[data-signin]', root).forEach(b => b.onclick = () => signIn().then(ok => {
      if (!ok) return; render(); syncPack();
      const i = (current.turns || []).findIndex(t => t.err === 'unauthorized'); if (i >= 0) askAI(i);
    }));
    $$('[data-retry]', root).forEach(b => b.onclick = () => { packState = null; render(); syncPack(); });
    const all = $('[data-all]', root); if (all) all.onclick = () => go('#/all');
    const m2 = $('[data-menu2]', root); if (m2) m2.onclick = menu;
    $$('[data-copy]', root).forEach(b => b.onclick = () => copy(copyText(PACK.guides.find(x => x.id === b.dataset.copy))));
    $$('[data-copyai]', root).forEach(ca => ca.onclick = () => {
      const a = current.turns[+ca.dataset.copyai].ai; copy(`*${a.title}*\n${a.answer}\n` + condText(a.condition) + (a.steps || []).map((s, i) => `${i + 1}. ${s.t || s.text}`).join('\n') + '\n\n(from No Need Ask IO, AI answer: please double-check)');
    });
  }
  async function copy(t) { try { await navigator.clipboard.writeText(t); toast('Copied. Paste it in WhatsApp.'); } catch (e) { sheet(`<h3>Copy this</h3><textarea style="width:100%;min-height:200px">${esc(t)}</textarea><button class="btn block" data-x>Close</button>`, el => { $('[data-x]', el).onclick = closeSheet; }); } }

  // REDEFINE Login (phone + email + PIN, the same on every REDEFINE app). The owner can still use the owner code.
  function signIn() {
    if (window.RLTeam && CFG.loginApi) return RLTeam.signIn({api: CFG.api, loginApi: CFG.loginApi, appName: 'No Need Ask IO', cancelable: true}).then(r => {
      if (r.session) { save('nnaio.session', r.session); packState = null; return true; }
      return r.old ? oldSignIn() : false;
    });
    return oldSignIn();
  }
  function oldSignIn() {
    return new Promise(done => {
      const el = sheet(`<h3>Sign in to the team server</h3><p>Enter your name and the REDEFINE team code (the same one as Form Filler). The ePartner guides then download to this phone.</p>
        <div class="f"><label for="gName">Your name</label><input id="gName" autocomplete="name"></div>
        <div class="f"><label for="gCode">Team code</label><input id="gCode" type="password" autocomplete="current-password"></div>
        <p class="muted" id="gMsg" role="alert" style="color:var(--err);min-height:18px"></p>
        <div class="row"><button class="btn" data-x>Cancel</button><button class="btn primary" data-ok>Sign in</button></div>`);
      $('[data-x]', el).onclick = () => { closeSheet(); done(false); };
      $('[data-ok]', el).onclick = async () => {
        const who = {name: $('#gName', el).value.trim(), code: $('#gCode', el).value.trim()};
        if (!who.name || !who.code) { $('#gMsg', el).textContent = 'Enter both.'; return; }
        $('[data-ok]', el).disabled = true; $('[data-ok]', el).textContent = 'Checking…';
        try { await post({op: 'login'}, who); save('nnaio.session', who); packState = null; closeSheet(); done(true); }
        catch (e) {
          $('#gMsg', el).textContent = e.code === 'unauthorized' ? 'That team code is not right.' : e.code === 'locked' ? 'Too many wrong tries. Wait 15 minutes.' : 'Could not reach the team server. Check your connection.';
          $('[data-ok]', el).disabled = false; $('[data-ok]', el).textContent = 'Sign in';
        }
      };
    });
  }

  function menu() {
    const s = session();
    sheet(`<h3>Settings</h3>
      <p>${s ? `Signed in as <b>${esc(s.name)}</b>.` : 'Not signed in.'} Guides on this phone: ${PACK ? `${PACK.guides.length} guides, version ${esc(PACK.ver)}` : 'none yet'}.</p>
      <button class="btn block" data-sync style="margin-bottom:8px">Check for new guides</button>
      <button class="btn block" data-own style="margin-bottom:8px">Owner: upload guides and library</button>
      ${s ? '<button class="btn ghost block" data-out>Sign out</button>' : '<button class="btn primary block" data-in>Sign in</button>'}
      <button class="btn block" data-x style="margin-top:8px">Close</button>`, el => {
      $('[data-x]', el).onclick = closeSheet;
      $('[data-sync]', el).onclick = async () => { closeSheet(); if (!session()) return toast('Sign in first'); toast('Checking…'); await syncPack(); if (packState === 'ok') toast('You have the latest guides'); else toast(PACK_MSG[packState] || PACK_MSG.offline); };
      $('[data-own]', el).onclick = () => { closeSheet(); ownerUpload(); };
      const o = $('[data-out]', el); if (o) o.onclick = () => sheet(`<h3>Sign out?</h3><p>The guides stay on this phone. You need to sign in again to ask the AI.</p><div class="row"><button class="btn" data-x>Cancel</button><button class="btn primary" data-ok>Sign out</button></div>`, e2 => {
        $('[data-x]', e2).onclick = closeSheet; $('[data-ok]', e2).onclick = () => { if (window.RLTeam) RLTeam.signOut(CFG.api, session(), CFG.loginApi); save('nnaio.session', null); if (load('rff.session', null)) toast('Note: your Form Filler sign-in on this phone is still active'); closeSheet(); render(); };
      });
      const i = $('[data-in]', el); if (i) i.onclick = () => { closeSheet(); signIn().then(ok => { if (ok) { render(); syncPack(); } }); };
    });
  }

  /* owner: pick nnaio_pack.json + nnaio_lib_*.json from tools/build-pack.js and send them to the team server */
  function ownerUpload() {
    const inp = $('#fPack'); inp.value = '';
    inp.onchange = async () => {
      const files = [...inp.files], items = [];
      for (const f of files) {
        if (/underwriting-knowledge-base.*\.md$/i.test(f.name)) { items.push({name: 'kbuw', file: f}); continue; } // Claude reads it for Underwriting questions
        if (/customer-service-knowledge-base.*\.md$/i.test(f.name)) { items.push({name: 'kbcs', file: f}); continue; } // ...and this one for Customer service
        const m = f.name.match(/nnaio_(pack|lib_(\d))\.json$/);
        if (!m) continue;
        items.push({name: m[2] ? 'lib' + m[2] : 'pack', file: f});
      }
      if (!items.length) return toast('Pick nnaio_pack.json, the nnaio_lib_ files or a knowledge-base .md file');
      items.sort((a, b) => a.name.localeCompare(b.name));
      sheet(`<h3>Replace the team's guides?</h3><p>This replaces what every agent downloads and what the AI searches:</p>
        <div class="cmp">${items.map(i => `${esc(i.file.name)} (${Math.round(i.file.size / 1024)} KB)`).join('<br>')}</div>
        <div class="f"><label for="oCode">Owner code (not saved)</label><input id="oCode" type="password" autocomplete="off"></div>
        <p class="muted" id="oMsg" role="alert" style="min-height:18px"></p>
        <div class="row"><button class="btn" data-x>Cancel</button><button class="btn primary" data-ok>Upload</button></div>`, el => {
        $('[data-x]', el).onclick = closeSheet;
        $('[data-ok]', el).onclick = async () => {
          const code = $('#oCode', el).value.trim(), msg = $('#oMsg', el), btn = $('[data-ok]', el);
          if (!code) { msg.textContent = 'Enter the owner code.'; return; }
          btn.disabled = true;
          const who = {name: (session() || {}).name || 'owner', code};
          try {
            for (let i = 0; i < items.length; i++) {
              msg.textContent = `Uploading ${i + 1} of ${items.length}: ${items[i].file.name}…`;
              await post({op: 'ioput', name: items[i].name, text: await items[i].file.text()}, who);
            }
            closeSheet(); toast('Uploaded. Agents get the new guides next time they open the app.'); await syncPack();
          } catch (e) {
            msg.textContent = e.code === 'not_allowed' || e.code === 'unauthorized' ? 'That is not the owner code.' : e.code === 'invalid_request' ? 'The team server rejected a file (wrong file, or the server needs its update).' : 'Upload failed: ' + (e.code || 'error') + '. Nothing after this file was sent.';
            btn.disabled = false;
          }
        };
      });
    };
    inp.click();
  }

  /* ---------- start ---------- */
  save('nnaio.recent', null); // questions are never kept on the phone (older versions saved the last few)
  render();
  DB.get('pack').then(p => { if (packOk(p)) { PACK = p; render(); } }).catch(() => {}).finally(() => syncPack());
  window.__nna = {ask, state: () => ({PACK: !!PACK, packState, current})}; // for tests
})();
