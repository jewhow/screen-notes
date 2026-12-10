/* Страница «Notes»: просмотр, поиск, перенос между категориями, цвета, правка, экспорт, настройки. */
const $ = s => document.querySelector(s);
const t = I18n.t;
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

let data = { notes: [], categories: [UNCAT], colors: {}, icons: {}, settings: { ocrLangs: [] } };
const view = { cat: null, q: '', layout: 'grid', sort: 'newest' };

// ---------- цвета ----------
const PALETTE = ['#8b5cf6', '#a855f7', '#ec4899', '#f97316', '#0ea5e9', '#22c55e', '#eab308', '#64748b', '#d946ef', '#e45f6f'];
const NEW_CATEGORY_PALETTE = ['#8b5cf6', '#ec4899', '#f97316', '#0ea5e9', '#22c55e', '#eab308'];
let newCategoryColor = null;

// Встроенные SVG-символы: работают автономно и не требуют внешнего набора иконок.
const CATEGORY_ICONS = {
  'graduation-cap': '<path d="m2 10 10-5 10 5-10 5-10-5Z"/><path d="M6 12v5c3.5 2.5 8.5 2.5 12 0v-5M22 10v6"/>',
  lightbulb: '<path d="M9 18h6M10 22h4M8.5 14.5A7 7 0 1 1 15.5 14.5c-.9.7-1.5 1.7-1.5 2.5h-4c0-.8-.6-1.8-1.5-2.5Z"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  heart: '<path d="M20.8 8.8c0 4.5-8.8 10.2-8.8 10.2S3.2 13.3 3.2 8.8A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 8.8 1.5Z"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z"/><path d="M3 9h18"/>',
  bookmark: '<path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4V4Z"/>',
  flask: '<path d="M9 3h6M10 3v6l-5.5 9.2A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.8L14 9V3M8 15h8"/>',
  network: '<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v5M5 17v-2a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v2"/>',
  laptop: '<rect x="4" y="4" width="16" height="12" rx="1.5"/><path d="M2 20h20l-2-4H4l-2 4Z"/>',
  gamepad: '<path d="M6 9h12a4 4 0 0 1 3.8 5.2l-1 3a2 2 0 0 1-3.3 1l-2.4-2.2H8.9l-2.4 2.2a2 2 0 0 1-3.3-1l-1-3A4 4 0 0 1 6 9Z"/><path d="M7 12v4M5 14h4M16 13h.01M19 15h.01"/>',
  camera: '<path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v11H3V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.5"/>',
  music: '<path d="M9 18V5l12-2v13M9 18a3 3 0 1 1-3-3c1.7 0 3 1.3 3 3ZM21 16a3 3 0 1 1-3-3c1.7 0 3 1.3 3 3Z"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.4-3.4 1.8 1.8 0 0 1 1.3-3.1H18a3 3 0 0 0 3-3c0-4.7-4-8.5-9-8.5Z"/><path d="M7.5 10h.01M10 7.5h.01M14 7.5h.01M16.5 10h.01"/>',
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1V10Z"/>',
  wrench: '<path d="M14.5 6.5a5 5 0 0 0-6.8 6.8L3 18a2.1 2.1 0 0 0 3 3l4.7-4.7a5 5 0 0 0 6.8-6.8l-3 3-3-3 3-3Z"/>',
  'book-open': '<path d="M12 7v14M12 7C9 4.5 5.5 4 2.5 5v14c3-.9 6.5-.5 9.5 2M12 7c3-2.5 6.5-3 9.5-2v14c-3-.9-6.5-.5-9.5 2"/>',
  sparkles: '<path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>',
  leaf: '<path d="M20 4C10 4 4 8 4 15a5 5 0 0 0 5 5c7 0 11-6 11-16Z"/><path d="M4 21c3-5 7-8 12-11"/>',
  calculator: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8v4H8zM8 14h2M14 14h2M8 18h2M14 18h2"/>',
  server: '<rect x="3" y="3" width="18" height="8" rx="2"/><rect x="3" y="13" width="18" height="8" rx="2"/><path d="M7 7h.01M7 17h.01M11 7h6M11 17h6"/>',
  shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
  coffee: '<path d="M4 8h13v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8ZM17 10h2a2 2 0 1 1 0 4h-2M7 3v2M12 3v2M16 3v2"/>',
  rocket: '<path d="M12 2c4 2 7 6 7 11l-7 8-7-8c0-5 3-9 7-11Z"/><path d="M9 12h6M12 2v4M5 15l-3 4 5-1M19 15l3 4-5-1"/>',
};
const CATEGORY_ICON_KEYS = Object.keys(CATEGORY_ICONS);
const iconLabel = key => key ? t('icon.' + key) : t('icon.none');
function categoryGlyph(key, className = 'category-icon') {
  if (!key || !CATEGORY_ICONS[key]) return null;
  const el = h('span', { class: className, 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="0 0 24 24">${CATEGORY_ICONS[key]}</svg>`;
  return el;
}


function hslToHex(hue, s, l) {
  s /= 100; l /= 100;
  const k = n => (n + hue / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const x = v => Math.round(255 * v).toString(16).padStart(2, '0');
  return '#' + x(f(0)) + x(f(8)) + x(f(4));
}
// Автоматический цвет — по названию, чтобы он не менялся между запусками.
function autoColor(name) {
  if (name === UNCAT) return '#7b8798';
  let x = 0;
  for (const ch of name) x = (x * 31 + ch.charCodeAt(0)) % 360;
  return hslToHex(x, 55, 52);
}
const catColor = name => data.colors[name] || autoColor(name);
const catLabel = name => I18n.catName(name);

const fmtDate = ms => new Date(ms).toLocaleString(I18n.locale, { dateStyle: 'medium', timeStyle: 'short' });
const hostOf = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

function visibleNotes() {
  const q = view.q.trim().toLowerCase();
  const notes = data.notes.filter(n => {
    if (view.cat != null && n.category !== view.cat) return false;
    if (!q) return true;
    return (n.text + ' ' + (n.ocrText || '') + ' ' + n.title + ' ' + catLabel(n.category) + ' ' + n.url).toLowerCase().includes(q);
  });
  if (view.sort === 'oldest') notes.sort((a, b) => a.createdAt - b.createdAt);
  else if (view.sort === 'az') notes.sort((a, b) => (a.title || a.text || '').localeCompare(b.title || b.text || '', I18n.locale));
  else notes.sort((a, b) => b.createdAt - a.createdAt);
  return notes;
}

// ---------- всплывающие панели ----------
const pops = [];
function updateSettingsScrollLock() {
  document.documentElement.classList.toggle('settings-open', $('#settings-pop').classList.contains('open'));
}
function closePops(except) {
  closeActionMenu(false);
  cancelRecording();
  for (const p of pops) if (p !== except) { p.pop.classList.remove('open'); p.btn.setAttribute('aria-expanded', 'false'); }
  updateSettingsScrollLock();
}
function makePopover(btn, pop) {
  const entry = { btn, pop };
  pops.push(entry);
  btn.addEventListener('click', e => {
    e.stopPropagation();
    const willOpen = !pop.classList.contains('open');
    closePops(entry);
    pop.classList.toggle('open', willOpen);
    btn.setAttribute('aria-expanded', String(willOpen));
    updateSettingsScrollLock();
    if (willOpen && pop !== $('#settings-pop')) {
      pop.style.removeProperty('--popover-x');
      const rect = pop.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const shift = rect.left < 8 ? 8 - rect.left : rect.right > width - 8 ? width - 8 - rect.right : 0;
      if (shift) pop.style.setProperty('--popover-x', shift + 'px');
    }
  });
  pop.addEventListener('click', e => e.stopPropagation());
}
document.addEventListener('click', () => closePops());
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const open = pops.find(p => p.pop.classList.contains('open'));
  if (open) { e.preventDefault(); closePops(); open.btn.focus(); }
});
makePopover($('#settings-btn'), $('#settings-pop'));
makePopover($('#color-btn'), $('#color-pop'));
makePopover($('#icon-btn'), $('#icon-pop'));
makePopover($('#export-btn'), $('#export-pop'));
$('#settings-close').addEventListener('click', () => { closePops(); $('#settings-btn').focus(); });

// Left navigation remains fixed; on small windows it works as a drawer.
const narrowSidebar = matchMedia('(max-width:620px)');
function setSidebarOpen(open, restoreFocus = false) {
  const active = open && narrowSidebar.matches;
  document.documentElement.classList.toggle('sidebar-open', active);
  $('#sidebar-toggle').setAttribute('aria-expanded', String(active));
  $('#sidebar').inert = narrowSidebar.matches && !active;
  $('main').inert = active || document.documentElement.classList.contains('note-opened');
  if (!active) {
    closePops();
    if (restoreFocus && narrowSidebar.matches) $('#sidebar-toggle').focus();
  } else {
    $('#cats .cat[aria-current=true]')?.focus();
  }
}
$('#sidebar-toggle').addEventListener('click', () => setSidebarOpen(true));
$('#sidebar-backdrop').addEventListener('click', () => setSidebarOpen(false, true));
narrowSidebar.addEventListener('change', () => setSidebarOpen(false));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !e.defaultPrevented && document.documentElement.classList.contains('sidebar-open')) {
    setSidebarOpen(false, true);
  }
});

let toastTimer = null;
function showToast(message, kind = 'done') {
  const toast = $('#settings-toast');
  toast.textContent = message;
  toast.dataset.kind = kind;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), kind === 'error' ? 3500 : 2400);
}

async function saveSettings(patch) {
  try {
    await Store.setSettings(patch);
    showToast(t('toast.settingsSaved'));
    return true;
  } catch (error) {
    showToast(t('toast.settingsSaveFail'), 'error');
    return false;
  }
}

// ---------- отрисовка ----------
function renderCats() {
  const nav = $('#cats');
  nav.replaceChildren();
  const counts = new Map();
  for (const n of data.notes) counts.set(n.category, (counts.get(n.category) || 0) + 1);
  const item = (name, label, count, color) => {
    const storedIcon = name == null ? null : data.icons?.[name];
    const icon = storedIcon && CATEGORY_ICONS[storedIcon] ? storedIcon : null;
    const marker = icon ? categoryGlyph(icon) : h('i', { class: 'dot', style: color ? 'background:' + color : null });
    if (icon && marker) marker.style.color = color || 'currentColor';
    return h('button', {
      class: 'cat', type: 'button',
      'aria-current': view.cat === name ? 'true' : 'false',
      onclick: () => { view.cat = name; closePops(); render(); if (narrowSidebar.matches) setSidebarOpen(false, true); window.scrollTo(0, 0); },
    }, marker, h('span', { class: 'nm', text: label }), h('span', { class: 'ct', text: String(count) }));
  };
  nav.append(item(null, t('view.all'), data.notes.length, null));
  for (const c of data.categories) nav.append(item(c, catLabel(c), counts.get(c) || 0, catColor(c)));
}

function renderColor() {
  const btn = $('#color-btn');
  btn.hidden = view.cat == null;
  if (view.cat == null) {
    // закрываем только панель цвета; открытые настройки не трогаем (иначе они закрывались бы при любой смене настройки)
    const p = pops.find(x => x.btn === btn);
    if (p) { p.pop.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
    return;
  }
  const cur = catColor(view.cat);
  $('#color-dot').style.background = cur;
  $('#color-custom').value = cur;
  const sw = $('#swatches');
  sw.replaceChildren(...PALETTE.map(c => h('button', {
    class: 'sw', type: 'button', style: 'background:' + c, title: c, 'aria-label': c,
    'aria-pressed': String(c === cur),
    onclick: async () => { closePops(); await Store.setCategoryColor(view.cat, c); },
  })));
}

function renderIcon() {
  const btn = $('#icon-btn');
  btn.hidden = view.cat == null;
  if (view.cat == null) {
    const p = pops.find(x => x.btn === btn);
    if (p) { p.pop.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); }
    return;
  }
  const storedIcon = data.icons?.[view.cat] || null;
  const current = storedIcon && CATEGORY_ICONS[storedIcon] ? storedIcon : null;
  const mark = $('#icon-current');
  mark.replaceChildren(current ? categoryGlyph(current) : h('span', { class: 'no-icon-mark', text: '＋' }));
  const options = $('#icon-options');
  const keys = [null, ...CATEGORY_ICON_KEYS];
  options.replaceChildren(...keys.map(key => {
    const active = (current || null) === key;
    const marker = key ? categoryGlyph(key) : h('span', { class: 'no-icon-mark', text: '—' });
    return h('button', {
      class: 'icon-option', type: 'button', title: iconLabel(key),
      'aria-label': iconLabel(key), 'aria-pressed': String(active),
      onclick: async () => {
        const category = view.cat;
        closePops();
        await Store.setCategoryIcon(category, key);
        showToast(t('toast.categoryIconSaved'));
      },
    }, marker, h('small', { text: iconLabel(key) }));
  }));
}

function renderNewCategoryAppearance() {
  const swatches = $('#newcat-swatches');
  const choices = [null, ...NEW_CATEGORY_PALETTE];
  swatches.replaceChildren(...choices.map(color => h('button', {
    class: 'mini-swatch' + (color ? '' : ' auto'), type: 'button',
    style: color ? '--swatch:' + color : null,
    title: color || t('color.auto'), 'aria-label': color || t('color.auto'),
    'aria-pressed': String((newCategoryColor || null) === color),
    text: color ? '' : 'A',
    onclick: () => {
      newCategoryColor = color;
      if (color) $('#newcat-custom').value = color;
      renderNewCategoryAppearance();
    },
  })));
  const select = $('#newcat-icon');
  const selected = select.value;
  select.replaceChildren(h('option', { value: '', text: t('icon.none') }), ...CATEGORY_ICON_KEYS.map(key => h('option', { value: key, text: iconLabel(key) })));
  select.value = selected;
}

const objectUrls = [];
function imageBlock(n, full = false, onOpen = null) {
  const img = h('img', { class: 'shot', alt: n.text || n.title || t('card.screenshot'), title: t('card.openFull'), decoding: 'async' });
  ImgDB.get(n.imageId).then(blob => {
    if (!img.isConnected) return;
    if (!blob) { img.replaceWith(h('div', { class: 'text', text: t('card.imgMissing') })); return; }
    const url = URL.createObjectURL(blob);
    (full ? detailUrls : objectUrls).push(url);
    img.src = url;
  }).catch(() => img.replaceWith(h('div', { class: 'text', text: t('card.imgFail') })));
  img.addEventListener('click', () => { if (onOpen) onOpen(); else if (img.src) window.open(img.src, '_blank'); });
  return img;
}

// One workspace-level menu avoids clipping against the rounded card or viewer.
const noteActionMenu = $('#note-action-menu');
let actionTrigger = null;
const ACTION_ICONS = {
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  edit: '<path d="m15 5 4 4M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15Z"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  delete: '<path d="M4 7h16m-14 0 1 14h10l1-14M9 7V4h6v3m-5 4v6m4-6v6"/>',
  more: '<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>'
};
function actionIcon(name) {
  const icon = h('span', { class: 'note-action-icon', 'aria-hidden': 'true' });
  icon.innerHTML = `<svg viewBox="0 0 24 24">${ACTION_ICONS[name]}</svg>`;
  return icon;
}
function closeActionMenu(restoreFocus = false) {
  const trigger = actionTrigger;
  actionTrigger = null;
  noteActionMenu.hidden = true;
  noteActionMenu.replaceChildren();
  if (trigger) {
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus && trigger.isConnected) trigger.focus({ preventScroll: true });
  }
}
function positionActionMenu() {
  if (!actionTrigger?.isConnected || noteActionMenu.hidden) return;
  // Match the visible workspace rather than the full document width.
  const rect = actionTrigger.getBoundingClientRect();
  const viewportWidth = document.documentElement.clientWidth;
  const viewportHeight = document.documentElement.clientHeight;
  const sidebarEdge = narrowSidebar.matches ? 0 : $('#sidebar').getBoundingClientRect().right;
  const minLeft = Math.min(viewportWidth - 8, sidebarEdge + 8);
  const availableWidth = Math.max(1, viewportWidth - minLeft - 8);
  noteActionMenu.style.maxWidth = availableWidth + 'px';
  noteActionMenu.style.maxHeight = Math.max(1, viewportHeight - 16) + 'px';
  const { width, height } = noteActionMenu.getBoundingClientRect();
  const left = Math.max(minLeft, Math.min(rect.right - width, viewportWidth - width - 8));
  const top = rect.bottom + 6 + height <= viewportHeight - 8
    ? rect.bottom + 6
    : Math.max(8, Math.min(rect.top - height - 6, viewportHeight - height - 8));
  noteActionMenu.style.left = left + 'px';
  noteActionMenu.style.top = top + 'px';
}
function openActionMenu(trigger, actions) {
  if (actionTrigger === trigger) { closeActionMenu(true); return; }
  closePops();
  actionTrigger = trigger;
  trigger.setAttribute('aria-expanded', 'true');
  for (const action of actions) {
    const item = h('button', {
      class: 'note-action-item' + (action.icon === 'delete' ? ' note-action-danger' : ''),
      type: 'button', role: 'menuitem', tabindex: '-1',
      onclick: () => { closeActionMenu(true); action.run(); }
    }, actionIcon(action.icon), h('span', { text: action.label }));
    noteActionMenu.append(item);
  }
  noteActionMenu.hidden = false;
  positionActionMenu();
  noteActionMenu.querySelector('button')?.focus({ preventScroll: true });
}
noteActionMenu.addEventListener('click', e => e.stopPropagation());
noteActionMenu.addEventListener('keydown', e => {
  const buttons = [...noteActionMenu.querySelectorAll('button')];
  if (!buttons.length) return;
  const index = buttons.indexOf(document.activeElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
    e.preventDefault();
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 :
      (index + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next].focus();
  } else if (e.key === 'Tab') {
    // Resume normal keyboard traversal from the originating card.
    closeActionMenu(true);
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !e.defaultPrevented && actionTrigger) {
    e.preventDefault();
    closeActionMenu(true);
  }
});
window.addEventListener('resize', () => closeActionMenu(true));
document.addEventListener('scroll', e => {
  if (actionTrigger && !noteActionMenu.contains(e.target)) closeActionMenu(false);
}, true);

function card(n, full = false, editing = false) {
  const isImg = n.source === 'image';
  const open = () => openNote(n, root.querySelector('.note-open'));
  const shot = isImg ? imageBlock(n, full, full ? null : open) : null;
  const body = h('div', { class: 'text', text: n.text });
  body.hidden = isImg && !n.text;
  const root = h('article', { class: 'card' + (full ? ' card-full' : ' card-preview') + (isImg ? ' card-image' : ''), style: '--c:' + catColor(n.category) });
  const storedCategoryIcon = data.icons?.[n.category];
  const categoryIcon = storedCategoryIcon && CATEGORY_ICONS[storedCategoryIcon] ? storedCategoryIcon : null;
  const categoryMarker = categoryIcon
    ? categoryGlyph(categoryIcon)
    : h('i', { class: 'dot', style: 'background:' + catColor(n.category) });
  const categoryBadge = h('div', { class: 'card-category' }, categoryMarker, h('span', { text: catLabel(n.category) }));
  const typeBadge = h('span', { class: 'tag', text: isImg ? t('badge.shot') : n.source === 'ocr' ? t('badge.ocr') : t('badge.text') });
  const header = h('div', { class: 'note-card-head' }, categoryBadge, typeBadge);

  const move = h('select', { class: 'move', 'aria-label': t('card.catAria'), onchange: e => Store.updateNote(n.id, { category: e.target.value }) },
    ...data.categories.map(c => h('option', { value: c, text: catLabel(c), selected: c === n.category })));
  const more = full ? null : h('button', { class: 'note-open', type: 'button', text: t('card.readMore'), onclick: open });
  const controls = h('div', { class: 'note-controls' }, more, move);

  const menuButton = h('button', {
    class: 'note-more-btn', type: 'button', 'aria-label': t('card.actions'),
    title: t('card.actions'), 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': 'note-action-menu'
  }, actionIcon('more'));
  const footerActions = h('div', { class: 'note-footer-actions' }, menuButton);
  const created = new Date(n.createdAt);
  const footer = h('div', { class: 'note-footer' },
    h('time', { class: 'note-date', datetime: Number.isFinite(created.getTime()) ? created.toISOString() : null, text: fmtDate(n.createdAt) }),
    footerActions);
  const sourceLink = n.url ? h('a', { class: 'note-source', href: n.url, target: '_blank', rel: 'noopener noreferrer', title: n.url, text: n.title || hostOf(n.url) }) : null;
  const meta = h('div', { class: 'meta' }, sourceLink, footer);

  menuButton.addEventListener('click', e => {
    e.stopPropagation();
    const actions = [];
    // Copy recognized text only when it is actually available for an image.
    if (!isImg || n.ocrText) actions.push({
      icon: 'copy', label: isImg ? t('card.copyShot') : t('card.copy'), run: async () => {
        try {
          await navigator.clipboard.writeText(isImg ? n.ocrText : n.text);
          showToast(t('card.copied'));
        } catch {
          showToast(t('card.copyFail'), 'error');
        }
      }
    });
    actions.push({
      icon: 'edit', label: isImg ? t('card.caption') : t('card.edit'),
      run: () => full ? startEdit() : openNote(n, menuButton, true)
    });
    if (isImg) actions.push({ icon: 'download', label: t('card.download'), run: () => saveImage(n) });
    actions.push({
      icon: 'delete', label: t('card.delete'),
      run: () => { if (confirm(t('card.delConfirm'))) Store.deleteNote(n.id); }
    });
    openActionMenu(menuButton, actions);
  });

  function startEdit() {
    const ta = h('textarea', { class: 'edit', 'aria-label': isImg ? t('card.captionPh') : t('card.textAria') });
    ta.value = n.text;
    if (isImg) ta.placeholder = t('card.captionPh');
    const save = h('button', { class: 'note-edit-save', type: 'button', text: t('card.save'), onclick: () => Store.updateNote(n.id, { text: ta.value }) });
    const cancel = h('button', { class: 'note-edit-cancel', type: 'button', text: t('card.cancel'), onclick: () => refreshDetail(n) });
    body.hidden = false;
    body.replaceWith(ta);
    footerActions.replaceChildren(save, cancel);
    ta.focus();
  }

  if (full) {
    root.append(header, ...(shot ? [shot] : []), body);
    if (isImg && n.ocrText) {
      const recognized = h('details', { class: 'note-ocr' }, h('summary', { text: t('card.recognizedText') }), h('div', { class: 'text', text: n.ocrText }));
      root.append(recognized);
    }
    root.append(controls, meta);
    if (editing) startEdit();
  } else {
    const preview = h('div', { class: 'note-preview' }, ...(shot ? [shot] : []), body);
    root.append(header, preview, controls, meta);
  }
  return root;
}

// Full-note viewer occupies only the workspace, leaving navigation accessible.
const list = $('#list');
const detailUrls = [];
const overlay = $('#note-overlay');
const detailContent = $('#note-dialog-content');
let detailTrigger = null;
function releaseDetailImages() {
  for (const url of detailUrls.splice(0)) URL.revokeObjectURL(url);
}
function refreshDetail(n, edit = false) {
  closeActionMenu(false);
  detailContent.replaceChildren();
  releaseDetailImages();
  detailContent.append(card(n, true, edit));
  detailContent.scrollTop = 0;
  if (edit) detailContent.querySelector('.edit')?.focus();
  else if (overlay.contains(document.activeElement) || document.activeElement === document.body) $('#note-dialog-close').focus({ preventScroll: true });
}
function openNote(n, trigger, edit = false) {
  closePops();
  detailTrigger = trigger;
  overlay.hidden = false;
  document.documentElement.classList.add('note-opened');
  $('main').inert = true;
  refreshDetail(n, edit);
  if (!edit) $('#note-dialog-close').focus();
}
function closeNote(restoreFocus = true) {
  closeActionMenu(false);
  if (overlay.hidden) return;
  overlay.hidden = true;
  detailContent.replaceChildren();
  releaseDetailImages();
  document.documentElement.classList.remove('note-opened');
  $('main').inert = document.documentElement.classList.contains('sidebar-open');
  if (restoreFocus && detailTrigger?.isConnected) detailTrigger.focus();
  detailTrigger = null;
}
$('#note-dialog-close').addEventListener('click', () => closeNote());
overlay.addEventListener('click', e => { if (e.target === overlay) closeNote(); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !e.defaultPrevented && !overlay.hidden) {
    e.preventDefault();
    closeNote();
  }
});

function renderList() {
  closeNote(false);
  list.dataset.layout = view.layout;
  $('#layout-grid').setAttribute('aria-pressed', String(view.layout === 'grid'));
  $('#layout-list').setAttribute('aria-pressed', String(view.layout === 'list'));
  $('#sort-order').value = view.sort;
  list.replaceChildren();
  for (const u of objectUrls.splice(0)) URL.revokeObjectURL(u);
  const notes = visibleNotes();
  $('#view-title').textContent = view.cat == null ? t('view.all') : catLabel(view.cat);
  $('#view-count').textContent = String(notes.length);
  const custom = view.cat != null && view.cat !== UNCAT;
  $('#rename').hidden = !custom;
  $('#delcat').hidden = !custom;

  if (!notes.length) {
    list.append(data.notes.length && (view.q || view.cat != null)
      ? h('div', { class: 'empty' }, h('strong', { text: t('empty.noneTitle') }), t('empty.noneBody'))
      : h('div', { class: 'empty' }, h('strong', { text: t('empty.title') }), t('empty.body', { ocr: shortcuts['ocr-region'] || '—', shot: shortcuts['shot-region'] || '—' })));
    return;
  }
  const fragment = document.createDocumentFragment();
  for (const n of notes) fragment.append(card(n));
  list.append(fragment);

}

const themePreference = value => ['light', 'dark'].includes(value) ? value : 'system';
function applyTheme(value) {
  const theme = themePreference(value);
  document.documentElement.dataset.theme = theme;
  $('#opt-theme').value = theme;
}
function renderSettings() {
  applyTheme(data.settings.theme);
  $('#opt-lang').value = I18n.lang;
  for (const cb of document.querySelectorAll('input[name=lang]')) cb.checked = data.settings.ocrLangs.includes(cb.value);
  $('#opt-fab').checked = !!data.settings.showSelectionButton;
}

function render() {
  if (view.cat != null && !data.categories.includes(view.cat)) view.cat = null;
  renderCats();
  renderList();
  renderColor();
  renderIcon();
}

async function reload() {
  await I18n.init();
  data = await Store.load();
  await loadShortcuts();
  document.title = t('ext.title');
  I18n.applyStatic();
  renderNewCategoryAppearance();
  render();
  renderSettings();
  renderShortcuts();
}

// ---------- действия ----------
$('#q').addEventListener('input', e => { view.q = e.target.value; renderList(); });
$('#layout-grid').addEventListener('click', () => { view.layout = 'grid'; renderList(); });
$('#layout-list').addEventListener('click', () => { view.layout = 'list'; renderList(); });
$('#sort-order').addEventListener('change', e => { view.sort = e.target.value; renderList(); });

$('#newcat').addEventListener('submit', async e => {
  e.preventDefault();
  const input = $('#newcat-name');
  if (!Store.cleanName(input.value)) return;
  const appearance = { color: newCategoryColor, icon: $('#newcat-icon').value || null };
  view.cat = await Store.addCategory(input.value, appearance);
  data = await Store.load();
  render();
  input.value = '';
  newCategoryColor = null;
  $('#newcat-icon').value = '';
  $('#newcat-custom').value = '#905cff';
  $('.newcat-options')?.removeAttribute('open');
  renderNewCategoryAppearance();
});

$('#rename').addEventListener('click', async () => {
  const name = prompt(t('cat.renamePrompt'), view.cat);
  if (name && Store.cleanName(name)) view.cat = await Store.renameCategory(view.cat, name);
});

$('#delcat').addEventListener('click', async () => {
  const count = data.notes.filter(n => n.category === view.cat).length;
  const msg = count
    ? t('cat.delConfirm', { cat: view.cat, n: count, un: catLabel(UNCAT) })
    : t('cat.delEmpty', { cat: view.cat });
  if (!confirm(msg)) return;
  const name = view.cat;
  view.cat = null;
  await Store.deleteCategory(name);
});

// цвет категории: «живой» предпросмотр при выборе, сохранение — когда выбор закончен
$('#color-custom').addEventListener('input', e => {
  if (view.cat == null) return;
  data.colors[view.cat] = e.target.value;
  $('#color-dot').style.background = e.target.value;
  renderCats();
  renderList();
});
$('#color-custom').addEventListener('change', e => { if (view.cat != null) Store.setCategoryColor(view.cat, e.target.value); });
$('#newcat-custom').addEventListener('input', e => {
  newCategoryColor = e.target.value;
  renderNewCategoryAppearance();
});
$('#color-auto').addEventListener('click', async () => {
  if (view.cat == null) return;
  closePops();
  await Store.setCategoryColor(view.cat, null);
});

$('#opt-lang').addEventListener('change', e => saveSettings({ lang: e.target.value }));
$('#opt-theme').addEventListener('change', async e => {
  const theme = themePreference(e.target.value);
  applyTheme(theme);
  if (!await saveSettings({ theme })) applyTheme(data.settings.theme);
});
for (const cb of document.querySelectorAll('input[name=lang]')) {
  cb.addEventListener('change', async () => {
    const langs = [...document.querySelectorAll('input[name=lang]:checked')].map(x => x.value);
    if (!langs.length) { cb.checked = true; return; } // нужен хотя бы один язык
    await saveSettings({ ocrLangs: langs });
  });
}
$('#opt-fab').addEventListener('change', e => saveSettings({ showSelectionButton: e.target.checked }));

async function saveImage(n) {
  const blob = await ImgDB.get(n.imageId);
  if (!blob) return;
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
  const stamp = new Date(n.createdAt).toISOString().slice(0, 19).replace(/[-:T]/g, '');
  download('screenshot-' + stamp + '.' + ext, blob.type || 'image/png', blob);
}

function download(name, mime, content) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

$('#exp-json').addEventListener('click', () => {
  closePops(); $('#export-btn').focus();
  download('notes.json', 'application/json', JSON.stringify(visibleNotes(), null, 2));
});

$('#exp-md').addEventListener('click', () => {
  closePops(); $('#export-btn').focus();
  const groups = new Map();
  for (const n of visibleNotes()) {
    if (!groups.has(n.category)) groups.set(n.category, []);
    groups.get(n.category).push(n);
  }
  let out = '';
  for (const [cat, items] of groups) {
    out += `## ${catLabel(cat)}\n\n`;
    for (const n of items) {
      out += (n.source === 'image'
        ? '*(' + t('card.screenshot').toLowerCase() + ')*' + (n.text ? ' ' + n.text : '')
        : n.text.split('\n').map(l => '> ' + l).join('\n')) + '\n\n';
      const date = new Date(n.createdAt).toISOString().slice(0, 10);
      out += '— ' + (n.url ? `[${n.title || hostOf(n.url)}](${n.url}), ` : '') + date + '\n\n';
    }
  }
  download('notes.md', 'text/markdown', out.trim() + '\n');
});

// ---------- горячие клавиши ----------
const CMD_ORDER = ['ocr-region', 'shot-region', 'save-selection'];
const CMD_LABEL = { 'ocr-region': 'popup.region', 'shot-region': 'popup.shot', 'save-selection': 'popup.selection' };
const IS_MAC = /Mac/i.test(navigator.platform);
const RESET_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>';
let shortcuts = {};
let recording = null;

const scMessage = text => { $('#sc-msg').textContent = text || ''; };

async function loadShortcuts() {
  try {
    const cmds = await browser.commands.getAll();
    shortcuts = Object.fromEntries(cmds.map(c => [c.name, c.shortcut || '']));
  } catch (e) { /* без списка сочетаний страница всё равно работает */ }
}

// Клавиши → строка в формате Firefox («Alt+Shift+O»). Берём физическую клавишу (e.code), чтобы раскладка не мешала.
function comboFromEvent(e) {
  const code = e.code || '';
  if (/^(Control|Alt|Shift|Meta|OS)(Left|Right)$/.test(code)) return null; // пока нажаты только модификаторы
  const NAMED = { Comma: 'Comma', Period: 'Period', Space: 'Space', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Insert: 'Insert', Delete: 'Delete', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right' };
  let key = null;
  if (/^Key[A-Z]$/.test(code)) key = code.slice(3);
  else if (/^Digit[0-9]$/.test(code)) key = code.slice(5);
  else if (/^F([1-9]|1[0-2])$/.test(code)) key = code;
  else key = NAMED[code] || null;
  if (!key) return { error: 'rejected' };
  const strong = e.ctrlKey || e.altKey || e.metaKey;
  if (!/^F\d+$/.test(key) && !strong) return { error: 'needMod' };
  const mods = [];
  if (e.ctrlKey) mods.push(IS_MAC ? 'MacCtrl' : 'Ctrl');
  if (e.altKey) mods.push('Alt');
  if (e.metaKey) mods.push(IS_MAC ? 'Command' : 'Ctrl');
  if (e.shiftKey) mods.push('Shift');
  return { combo: [...new Set([...mods, key])].join('+') };
}

function renderShortcuts() {
  $('#sc-list').replaceChildren(...CMD_ORDER.map(name => {
    const rec = recording === name;
    const current = shortcuts[name] || t('shortcuts.none');
    const label = t(CMD_LABEL[name]);
    const btn = h('button', {
      class: 'kbd' + (rec ? ' rec' : ''), type: 'button', 'aria-label': label + ': ' + current,
      text: rec ? t('shortcuts.press') : current,
      onclick: () => startRecording(name),
    });
    const reset = h('button', { class: 'icon', type: 'button', title: t('shortcuts.reset'), 'aria-label': t('shortcuts.reset') + ': ' + label, onclick: () => resetShortcut(name) });
    reset.innerHTML = RESET_ICON;
    return h('div', { class: 'sc-row' }, h('span', { class: 'sc-name', text: label }), btn, reset);
  }));
}

function startRecording(name) {
  if (recording === name) { cancelRecording(); return; }
  recording = name;
  scMessage('');
  renderShortcuts();
  const btn = document.querySelector('#sc-list .kbd.rec');
  if (btn) btn.focus();
}

function cancelRecording() {
  if (!recording) return;
  recording = null;
  renderShortcuts();
}

async function applyShortcut(name, combo) {
  const other = combo && CMD_ORDER.find(n => n !== name && (shortcuts[n] || '').toLowerCase() === combo.toLowerCase());
  if (other) { scMessage(t('shortcuts.taken', { fn: t(CMD_LABEL[other]) })); return; }
  try {
    await browser.commands.update({ name, shortcut: combo });
  } catch (err) {
    scMessage(t('shortcuts.rejected')); // остаёмся в режиме записи — можно нажать другое сочетание
    return;
  }
  recording = null;
  await loadShortcuts();
  renderShortcuts();
  renderList();
  scMessage('');
  showToast(t('shortcuts.saved'));
}

async function resetShortcut(name) {
  recording = null;
  try { await browser.commands.reset(name); } catch (err) { /* ignore */ }
  await loadShortcuts();
  renderShortcuts();
  renderList();
  scMessage('');
  showToast(t('shortcuts.saved'));
}

document.addEventListener('keydown', e => {
  if (!recording) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.key === 'Escape') { cancelRecording(); return; }
  if ((e.key === 'Backspace' || e.key === 'Delete') && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) { applyShortcut(recording, ''); return; }
  const r = comboFromEvent(e);
  if (!r) return;
  if (r.error) { scMessage(t('shortcuts.' + r.error)); return; }
  applyShortcut(recording, r.combo);
}, true);

// клик по любому другому месту внутри настроек отменяет запись
$('#settings-pop').addEventListener('click', e => { if (recording && !e.target.closest('.kbd')) cancelRecording(); }, true);

$('#sc-btn').addEventListener('click', () => {
  const acc = $('#sc-acc');
  const open = !acc.classList.contains('open');
  acc.classList.toggle('open', open);
  $('#sc-btn').setAttribute('aria-expanded', String(open));
  if (!open) { cancelRecording(); scMessage(''); }
});

browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  const setting = changes.settings;
  if (setting && Object.keys(changes).length === 1) {
    const old = setting.oldValue || {};
    const next = setting.newValue || {};
    const keys = new Set([...Object.keys(old), ...Object.keys(next)]);
    const onlyTheme = [...keys].every(key => key === 'theme' || JSON.stringify(old[key]) === JSON.stringify(next[key]));
    if (onlyTheme) {
      data.settings.theme = themePreference(next.theme);
      applyTheme(data.settings.theme);
      return;
    }
  }
  reload();
});
setSidebarOpen(false);
reload();
