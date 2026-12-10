/* Скрипт страницы: кнопка у выделенного текста, панель сохранения, выбор области экрана для OCR. */
(() => {
  if (window.__screenNotesLoaded) return;
  window.__screenNotesLoaded = true;

  const api = browser;
  const send = msg => api.runtime.sendMessage(msg);
  const NEW = '__new__';
  const t = I18n.t;
  const i18nReady = I18n.init();

  const settings = { showSelectionButton: true, theme: 'system' };
  api.storage.local.get('settings').then(d => {
    Object.assign(settings, d.settings || {});
    applyTheme();
  }).catch(() => {});
  api.storage.onChanged.addListener(ch => {
    if (ch.settings) {
      Object.assign(settings, { theme: 'system' }, ch.settings.newValue || {});
      applyTheme();
    }
  });

  const h = (tag, props = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null) el.append(kid);
    return el;
  };

  const CSS = `
:host{--theme-scheme:light;--ink:#24232a;--muted:#65646d;--paper:#fff;--well:#f5f5f7;--line:#dedde3;--accent:#6435b1;--on-accent:#fff;--soft:#eee8fa}
:host([data-theme=dark]){--theme-scheme:dark;--ink:#fbfbfe;--muted:#b4b3bc;--paper:#252428;--well:#131215;--line:#36353a;--accent:#b89cff;--on-accent:#211b2d;--soft:#393047}
@media (prefers-color-scheme:dark){:host(:not([data-theme=light])){--theme-scheme:dark;--ink:#fbfbfe;--muted:#b4b3bc;--paper:#252428;--well:#131215;--line:#36353a;--accent:#b89cff;--on-accent:#211b2d;--soft:#393047}}
*{box-sizing:border-box}
[hidden]{display:none!important}
button,input,select,textarea{font:inherit;color:inherit}
.fab{position:fixed;width:30px;height:30px;border-radius:50%;border:0;padding:0;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;cursor:pointer;box-shadow:0 3px 12px rgba(0,0,0,.3)}
.fab svg{width:16px;height:16px}
.fab:hover{filter:brightness(1.1)}
.panel{color-scheme:var(--theme-scheme);position:fixed;top:16px;right:16px;width:min(390px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;padding:14px;background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:10px;box-shadow:0 14px 44px rgba(0,0,0,.3);font:13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
.head{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.head h2{margin:0;font-size:14px;font-weight:650;flex:1}
.badge{font-size:11px;padding:1px 8px;border-radius:99px;background:var(--soft);color:var(--accent)}
.x{border:0;background:none;font-size:18px;line-height:1;cursor:pointer;color:var(--muted);padding:2px 7px;border-radius:6px}
.x:hover{background:var(--well)}
.ta{display:block;width:100%;min-height:120px;max-height:40vh;resize:vertical;padding:9px 10px;border:1px solid var(--line);border-radius:8px;background:var(--well);color:var(--ink);font:13.5px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
.ta.cap{min-height:56px}
.shot{display:block;width:100%;max-height:240px;object-fit:contain;margin-bottom:8px;border:1px solid var(--line);border-radius:8px;background:var(--well)}
.ta:focus,.field:focus{outline:2px solid var(--accent);outline-offset:1px}
.page{margin:6px 0 0;color:var(--muted);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.join{display:flex;gap:6px;align-items:center;margin-top:6px;color:var(--muted);font-size:12px;cursor:pointer}
.lbl{display:block;margin:12px 0 6px;font-weight:600}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{border:1px solid var(--line);background:var(--paper);border-radius:99px;padding:3px 11px;cursor:pointer}
.chip:hover{border-color:var(--accent)}
.chip[aria-pressed=true]{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
.hint{margin:6px 0 0;color:var(--muted);font-size:12px}
.field{display:block;width:100%;margin-top:8px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--paper)}
.row{display:flex;justify-content:flex-end;align-items:center;gap:8px;margin-top:14px}
.row .kbd{margin-right:auto;color:var(--muted);font-size:12px}
.btn{border:1px solid var(--line);background:var(--paper);border-radius:8px;padding:6px 14px;cursor:pointer}
.btn:hover{background:var(--well)}
.btn.primary{background:var(--accent);border-color:var(--accent);color:var(--on-accent);font-weight:600}
.btn.primary:hover{filter:brightness(1.08)}
.btn:disabled{opacity:.6;cursor:default}
.toast{position:fixed;right:18px;bottom:18px;max-width:320px;padding:10px 14px;border-radius:10px;background:#24232a;color:#fff;font:13px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.35)}
.toast[data-kind=error]{background:#8f2b24}
.toast[data-kind=done]{background:#1f6b45}
.bar{height:4px;margin-top:8px;border-radius:2px;background:rgba(255,255,255,.25);overflow:hidden}
.bar i{display:block;height:100%;width:0;background:#fff;transition:width .2s}
.shade{position:fixed;inset:0;cursor:crosshair;background:rgba(10,16,30,.22);user-select:none}
.shade.dragging{background:transparent}
.frame{position:fixed;border:2px solid var(--accent);box-shadow:0 0 0 100vmax rgba(10,16,30,.4)}
.rhint{position:fixed;top:14px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:99px;background:#24232a;color:#fff;font:13px system-ui,-apple-system,"Segoe UI",sans-serif;pointer-events:none;white-space:nowrap}
@media (prefers-reduced-motion:reduce){.bar i{transition:none}}
`;

  let host = null, root = null;
  function applyTheme() {
    if (host) host.dataset.theme = ['light', 'dark'].includes(settings.theme) ? settings.theme : 'system';
  }
  function ensureRoot() {
    if (host && host.isConnected) return root;
    host = document.createElement('div');
    host.id = 'screen-notes-host';
    applyTheme();
    host.style.cssText = 'all:initial!important;position:fixed!important;top:0!important;left:0!important;width:0!important;height:0!important;z-index:2147483647!important;';
    root = host.attachShadow({ mode: 'open' });
    root.append(h('style', { text: CSS }));
    // Чтобы горячие клавиши сайта не срабатывали, пока пишем заметку
    for (const t of ['keydown', 'keyup', 'keypress']) host.addEventListener(t, e => e.stopPropagation());
    document.documentElement.append(host);
    return root;
  }
  const inHost = e => host && e.composedPath && e.composedPath().includes(host);
  const pageInfo = () => ({ url: location.href, title: document.title });

  // ---------- выделенный текст ----------
  function getSelectionText() {
    const a = document.activeElement;
    if (a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && /^(text|search|url|tel|email)$/i.test(a.type)))) {
      try {
        const s = a.value.substring(a.selectionStart, a.selectionEnd);
        if (s) return s;
      } catch (e) { /* ignore */ }
    }
    return String(window.getSelection() || '');
  }

  // ---------- кнопка у выделения ----------
  let fab = null, fabText = '';
  const hideFab = () => { if (fab) { fab.remove(); fab = null; } };
  function showFab(x, y, text) {
    ensureRoot();
    hideFab();
    fabText = text;
    fab = h('button', { class: 'fab', type: 'button', title: t('fab.title'), 'aria-label': t('fab.aria') });
    fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 6h14M5 12h14M5 18h8"/></svg>';
    fab.style.left = Math.max(8, Math.min(x, window.innerWidth - 44)) + 'px';
    fab.style.top = Math.max(8, Math.min(y, window.innerHeight - 44)) + 'px';
    fab.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); });
    fab.addEventListener('click', e => {
      e.preventDefault();
      const t = fabText;
      hideFab();
      openPanel({ text: t, source: 'text', page: pageInfo() });
    });
    root.append(fab);
  }

  function maybeShowFab(x, y) {
    const text = getSelectionText().trim();
    if (!settings.showSelectionButton || text.length < 2) { hideFab(); return; }
    if (x == null) {
      const sel = window.getSelection();
      if (!sel.rangeCount) return;
      const r = sel.getRangeAt(0).getBoundingClientRect();
      x = r.right; y = r.bottom;
    }
    showFab(x + 8, y + 12, text);
  }

  document.addEventListener('mouseup', e => {
    if (inHost(e) || e.button !== 0) return;
    const { clientX, clientY } = e;
    setTimeout(() => maybeShowFab(clientX, clientY), 10);
  }, true);
  document.addEventListener('keyup', e => {
    if (inHost(e)) return;
    if (e.shiftKey || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a')) maybeShowFab();
  }, true);
  document.addEventListener('mousedown', e => { if (!inHost(e)) hideFab(); }, true);
  window.addEventListener('scroll', hideFab, true);

  // ---------- панель сохранения ----------
  let panel = null;
  // Превью рисуем на canvas, а не через <img src="data:…">: так строгая политика CSP сайта его не заблокирует.
  async function previewCanvas(dataUrl) {
    const bin = atob(dataUrl.split(',')[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    c.getContext('2d').drawImage(bmp, 0, 0);
    c.className = 'shot';
    return c;
  }

  const earlyText = new Map(); // текст со снимка мог прийти раньше, чем открылась панель
  let panelDiscard = null, panelApi = null;
  const closePanel = () => {
    if (panel) { panel.remove(); panel = null; }
    if (panelDiscard) { const f = panelDiscard; panelDiscard = null; f(); }
    panelApi = null;
  };

  async function openPanel({ text, source, page, previewUrl, pendingId }) {
    closePanel(); stopRegion(); hideFab();
    ensureRoot();
    const isImage = source === 'image';
    await i18nReady;
    let st;
    try { st = await send({ type: 'get-state' }); } catch (e) { return; }
    const cats = st.categories;

    const ta = h('textarea', {
      class: isImage ? 'ta cap' : 'ta', rows: isImage ? 2 : 6, spellcheck: 'false',
      placeholder: isImage ? t('panel.captionPh') : null, 'aria-label': isImage ? t('panel.captionAria') : t('panel.textAria'),
    });
    ta.value = text || '';
    const chips = h('div', { class: 'chips' });
    const hint = h('p', { class: 'hint' });
    const sel = h('select', { class: 'field', 'aria-label': t('panel.category') },
      ...cats.map(c => h('option', { value: c, text: I18n.catName(c) })),
      h('option', { value: NEW, text: t('panel.newCat') }));
    const inp = h('input', { class: 'field', type: 'text', maxlength: '40', placeholder: t('panel.newCatPh'), 'aria-label': t('panel.newCatPh') });
    inp.hidden = true;
    const saveBtn = h('button', { class: 'btn primary', type: 'button', text: t('panel.save') });

    let touched = false;
    const current = () => (sel.value === NEW ? { name: inp.value.trim(), isNew: true } : { name: sel.value, isNew: false });
    const markChips = () => {
      const cur = current().name.toLowerCase();
      for (const b of chips.children) b.setAttribute('aria-pressed', String(b.dataset.name.toLowerCase() === cur));
    };
    const choose = (name, isNew, fromUser) => {
      if (fromUser) touched = true;
      if (isNew) { sel.value = NEW; inp.hidden = false; inp.value = name; }
      else { sel.value = name; inp.hidden = true; }
      markChips();
    };
    sel.addEventListener('change', () => { touched = true; inp.hidden = sel.value !== NEW; if (!inp.hidden) inp.focus(); markChips(); });
    inp.addEventListener('input', () => { touched = true; markChips(); });

    choose(cats.includes(st.lastCategory) ? st.lastCategory : UNCAT, false, false);

    let extra = ''; // текст, распознанный на снимке
    let seq = 0;
    async function refresh() {
      const my = ++seq;
      let r;
      try { r = await send({ type: 'suggest', text: ta.value, extra, title: page.title, url: page.url }); } catch (e) { return; }
      if (my !== seq || !panel) return;
      chips.replaceChildren();
      for (const s of r.suggestions) {
        const b = h('button', {
          class: 'chip', type: 'button',
          title: s.why && s.why.length ? t('panel.sharedWords', { words: s.why.join(', ') }) : '',
          onclick: () => choose(s.name, s.isNew, true),
        }, s.isNew ? '＋ ' + s.name : I18n.catName(s.name));
        b.dataset.name = s.name;
        chips.append(b);
      }
      const first = r.suggestions[0];
      if (r.kind === 'existing') {
        hint.textContent = first.why.length ? t('hint.existingWhy', { cat: I18n.catName(first.name), words: first.why.join(', ') }) : t('hint.existing', { cat: I18n.catName(first.name) });
      } else if (r.kind === 'new') {
        hint.textContent = t('hint.new', { cat: first.name });
      } else {
        hint.textContent = t('hint.none');
      }
      if (!touched && first) choose(first.name, first.isNew, false); else markChips();
    }
    let debounce = null;
    ta.addEventListener('input', () => { clearTimeout(debounce); debounce = setTimeout(refresh, 350); });

    async function save() {
      const body = ta.value.trim();
      const ch = current();
      if (!body && !isImage) { ta.focus(); return; }
      if (ch.isNew && !ch.name) { inp.focus(); return; }
      saveBtn.disabled = true;
      try {
        const r = await send({ type: 'save-note', note: { text: body, category: ch.name, url: page.url, title: page.title, source, pendingId } });
        panelDiscard = null;
        closePanel();
        showStatus({ text: t('toast.saved', { cat: I18n.catName(r.category) }), kind: 'done' });
      } catch (e) {
        saveBtn.disabled = false;
        showStatus({ text: t('toast.saveFail'), kind: 'error' });
      }
    }
    saveBtn.addEventListener('click', save);

    let imgHint = null;
    const shotSlot = isImage ? h('div') : null;
    if (isImage) {
      previewCanvas(previewUrl).then(c => shotSlot.replaceChildren(c)).catch(() => {});
      imgHint = h('p', { class: 'hint', text: t('img.pending') });
      panelDiscard = () => { send({ type: 'discard-pending', id: pendingId }).catch(() => {}); };
      panelApi = {
        id: pendingId,
        onText(txt) {
          extra = txt;
          imgHint.textContent = txt.trim() ? t('img.done') : t('img.empty');
          refresh();
        },
      };
    }

    let joinRow = null;
    if (source === 'ocr') {
      let before = null;
      const cb = h('input', { type: 'checkbox' });
      cb.addEventListener('change', () => {
        if (cb.checked) {
          before = ta.value;
          ta.value = before.split(/\n{2,}/).map(p => p.replace(/\s*\n\s*/g, ' ')).join('\n\n');
        } else if (before != null) {
          ta.value = before;
        }
        refresh();
      });
      joinRow = h('label', { class: 'join' }, cb, t('panel.join'));
    }

    panel = h('div', { class: 'panel', role: 'dialog', 'aria-label': t('panel.title') },
      h('div', { class: 'head' },
        h('h2', { text: t('panel.title') }),
        h('span', { class: 'badge', text: source === 'image' ? t('badge.shot') : source === 'ocr' ? t('badge.ocr') : t('badge.text') }),
        h('button', { class: 'x', type: 'button', 'aria-label': t('panel.close'), text: '×', onclick: closePanel })),
      shotSlot,
      ta,
      joinRow,
      imgHint,
      h('div', { class: 'page', title: page.url || '', text: (page.title || page.url || '').slice(0, 120) }),
      h('span', { class: 'lbl', text: t('panel.category') }),
      chips, hint, sel, inp,
      h('div', { class: 'row' },
        h('span', { class: 'kbd', text: t('panel.keys') }),
        h('button', { class: 'btn', type: 'button', text: t('panel.cancel'), onclick: closePanel }),
        saveBtn));
    panel.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); closePanel(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); save(); }
    });
    root.append(panel);
    ta.focus();
    ta.setSelectionRange(0, 0);
    refresh();
    if (isImage && earlyText.has(pendingId)) panelApi.onText(earlyText.get(pendingId));
  }

  // ---------- сообщения о ходе работы ----------
  let toastEl = null, toastTimer = null;
  function showStatus({ text, progress, kind = 'info' }) {
    ensureRoot();
    if (!toastEl || !toastEl.isConnected) {
      toastEl = h('div', { class: 'toast', role: 'status' }, h('span', { class: 't' }), h('div', { class: 'bar' }, h('i')));
      root.append(toastEl);
    }
    toastEl.dataset.kind = kind;
    toastEl.querySelector('.t').textContent = text;
    const bar = toastEl.querySelector('.bar');
    bar.hidden = progress == null;
    if (progress != null) bar.firstChild.style.width = Math.round(progress * 100) + '%';
    clearTimeout(toastTimer);
    if (kind !== 'info') toastTimer = setTimeout(() => { if (toastEl) { toastEl.remove(); toastEl = null; } }, kind === 'error' ? 5000 : 2600);
  }

  // ---------- выбор области экрана ----------
  let regionEl = null, regionKey = null;
  function stopRegion() {
    if (regionEl) { regionEl.remove(); regionEl = null; }
    if (regionKey) { window.removeEventListener('keydown', regionKey, true); regionKey = null; }
  }

  function startRegion(mode = 'ocr') {
    closePanel(); hideFab(); stopRegion(); ensureRoot();
    const frame = h('div', { class: 'frame' });
    frame.hidden = true;
    const shade = h('div', { class: 'shade' }, frame, h('div', { class: 'rhint', text: t(mode === 'shot' ? 'region.shot' : 'region.ocr') }));
    regionEl = shade;
    root.append(shade);

    let x0 = 0, y0 = 0, drag = false;
    const rectOf = e => ({ x: Math.min(x0, e.clientX), y: Math.min(y0, e.clientY), w: Math.abs(e.clientX - x0), h: Math.abs(e.clientY - y0) });
    const draw = r => {
      frame.style.left = r.x + 'px'; frame.style.top = r.y + 'px';
      frame.style.width = r.w + 'px'; frame.style.height = r.h + 'px';
    };

    shade.addEventListener('mousedown', e => {
      e.preventDefault();
      drag = true; x0 = e.clientX; y0 = e.clientY;
      shade.classList.add('dragging');
      frame.hidden = false;
      draw(rectOf(e));
    });
    shade.addEventListener('mousemove', e => { if (drag) draw(rectOf(e)); });
    shade.addEventListener('contextmenu', e => e.preventDefault());
    shade.addEventListener('wheel', e => e.preventDefault(), { passive: false });
    shade.addEventListener('mouseup', async e => {
      if (!drag) return;
      drag = false;
      const r = rectOf(e);
      stopRegion();
      if (r.w < 10 || r.h < 10) return;
      // ждём, пока рамка и затемнение исчезнут с экрана, и только потом делаем снимок
      await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
      await new Promise(res => setTimeout(res, 90));
      try { await send({ type: 'region', mode, rect: r, dpr: window.devicePixelRatio || 1, page: pageInfo() }); } catch (err) { /* ignore */ }
    });

    regionKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stopRegion(); }
    };
    window.addEventListener('keydown', regionKey, true);
  }

  // ---------- команды от фона ----------
  api.runtime.onMessage.addListener(msg => {
    i18nReady.then(() => handleMessage(msg));
    return Promise.resolve(true);
  });

  function handleMessage(msg) {
    switch (msg.type) {
      case 'open-panel': openPanel(msg); break;
      case 'start-region': startRegion(msg.mode); break;
      case 'image-text':
        if (panelApi && panelApi.id === msg.id) panelApi.onText(msg.text || '');
        else earlyText.set(msg.id, msg.text || '');
        break;
      case 'status': showStatus(msg); break;
      case 'save-current-selection': {
        const text = getSelectionText().trim();
        if (text) openPanel({ text, source: 'text', page: pageInfo() });
        else showStatus({ text: t('toast.noSelection'), kind: 'error' });
        break;
      }
    }
  }
})();
