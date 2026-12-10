/* Фоновая страница: меню, горячие клавиши, снимки экрана, распознавание текста (OCR), подсказки категорий, сохранение. */

const MENU = {
  SAVE: 'save-selection',
  OCR_REGION: 'ocr-region',
  SHOT_REGION: 'shot-region',
  SHOT_VISIBLE: 'shot-visible',
  OCR_IMAGE: 'ocr-image',
  SAVE_IMAGE: 'save-image',
};

const T = (key, params) => I18n.t(key, params);

// ---------- меню ----------
function buildMenus() {
  browser.contextMenus.removeAll().then(() => {
    const pageCtx = ['page', 'selection', 'frame', 'link'];
    browser.contextMenus.create({ id: MENU.SAVE, title: T('menu.save'), contexts: ['selection'] });
    browser.contextMenus.create({ id: MENU.OCR_REGION, title: T('menu.ocrRegion'), contexts: pageCtx });
    browser.contextMenus.create({ id: MENU.SHOT_REGION, title: T('menu.shotRegion'), contexts: pageCtx });
    browser.contextMenus.create({ id: MENU.SHOT_VISIBLE, title: T('menu.shotVisible'), contexts: pageCtx });
    browser.contextMenus.create({ id: MENU.SAVE_IMAGE, title: T('menu.saveImage'), contexts: ['image'] });
    browser.contextMenus.create({ id: MENU.OCR_IMAGE, title: T('menu.ocrImage'), contexts: ['image'] });
  });
}
I18n.init().then(buildMenus);
I18n.onChange(buildMenus); // язык сменили в настройках — пересобираем меню

browser.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab) return;
  const page = { url: tab.url, title: tab.title };
  switch (info.menuItemId) {
    case MENU.SAVE:
      if (info.selectionText) sendToTab(tab.id, { type: 'open-panel', text: info.selectionText.trim(), source: 'text', page });
      break;
    case MENU.OCR_REGION: sendToTab(tab.id, { type: 'start-region', mode: 'ocr' }); break;
    case MENU.SHOT_REGION: sendToTab(tab.id, { type: 'start-region', mode: 'shot' }); break;
    case MENU.SHOT_VISIBLE: setTimeout(() => runShot(tab.id, () => captureSource(tab.windowId), page), 200); break;
    case MENU.OCR_IMAGE: if (info.srcUrl) runOcr(tab.id, () => sourceFromImageUrl(info.srcUrl), page); break;
    case MENU.SAVE_IMAGE: if (info.srcUrl) runShot(tab.id, () => sourceFromImageUrl(info.srcUrl), page); break;
  }
});

browser.commands.onCommand.addListener(async name => {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  if (name === 'ocr-region') sendToTab(tab.id, { type: 'start-region', mode: 'ocr' });
  if (name === 'shot-region') sendToTab(tab.id, { type: 'start-region', mode: 'shot' });
  if (name === 'save-selection') sendToTab(tab.id, { type: 'save-current-selection' });
});

// Отправка во вкладку; если скрипт страницы ещё не подгружен (вкладка открыта до установки) — подгружаем.
async function sendToTab(tabId, msg) {
  try {
    return await browser.tabs.sendMessage(tabId, msg, { frameId: 0 });
  } catch (e) {
    try {
      await browser.tabs.executeScript(tabId, { file: 'shared/i18n.js', frameId: 0 });
      await browser.tabs.executeScript(tabId, { file: 'content/content.js', frameId: 0 });
      return await browser.tabs.sendMessage(tabId, msg, { frameId: 0 });
    } catch (e2) {
      flagUnavailable(tabId);
    }
  }
}

function flagUnavailable(tabId) {
  browser.browserAction.setBadgeBackgroundColor({ color: '#b3261e', tabId });
  browser.browserAction.setBadgeText({ text: '!', tabId });
  browser.browserAction.setTitle({ title: T('badge.unavailable'), tabId });
  setTimeout(() => {
    browser.browserAction.setBadgeText({ text: '', tabId }).catch(() => {});
    browser.browserAction.setTitle({ title: T('ext.title'), tabId }).catch(() => {});
  }, 4000);
}

const status = (tabId, text, kind = 'info', progress = null) =>
  sendToTab(tabId, { type: 'status', text, kind, progress });

// ---------- источники изображений ----------
// Источник: { img, sx, sy, sw, sh, cleanup? } — какая часть какой картинки нас интересует.
async function loadImage(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

async function captureSource(windowId, rect, dpr) {
  const dataUrl = await browser.tabs.captureVisibleTab(windowId, { format: 'png' });
  const img = await loadImage(dataUrl);
  if (!rect) return { img, sx: 0, sy: 0, sw: img.width, sh: img.height };
  const sx = Math.max(0, Math.round(rect.x * dpr));
  const sy = Math.max(0, Math.round(rect.y * dpr));
  const sw = Math.min(img.width - sx, Math.round(rect.w * dpr));
  const sh = Math.min(img.height - sy, Math.round(rect.h * dpr));
  if (sw < 4 || sh < 4) throw new Error(T('err.areaSmall'));
  return { img, sx, sy, sw, sh };
}

async function sourceFromImageUrl(url) {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(T('err.imgLoad'));
  const objectUrl = URL.createObjectURL(await resp.blob());
  const img = await loadImage(objectUrl);
  const sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
  if (!sw || !sh) { URL.revokeObjectURL(objectUrl); throw new Error(T('err.imgRead')); }
  return { img, sx: 0, sy: 0, sw, sh, cleanup: () => URL.revokeObjectURL(objectUrl) };
}

// Увеличиваем мелкий текст, переводим в градации серого, тёмный фон инвертируем — так Tesseract ошибается реже.
async function prepareBlob(img, sx, sy, sw, sh) {
  let scale = sw < 600 ? 3 : sw < 1200 ? 2 : 1;
  if (sw * scale * sh * scale > 16e6) scale = 1;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * scale));
  c.height = Math.max(1, Math.round(sh * scale));
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const id = ctx.getImageData(0, 0, c.width, c.height);
  const d = id.data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) {
    const g = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    d[i] = d[i + 1] = d[i + 2] = g;
    sum += g;
  }
  if (sum / (d.length / 4) < 110) {
    for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = 255 - d[i]; }
  }
  ctx.putImageData(id, 0, 0);
  return new Promise(res => c.toBlob(res, 'image/png'));
}

// Цветная копия для хранения/превью: не шире maxW, без увеличения.
function renderCrop(src, maxW) {
  const k = Math.min(1, maxW / src.sw);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(src.sw * k));
  c.height = Math.max(1, Math.round(src.sh * k));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src.img, src.sx, src.sy, src.sw, src.sh, 0, 0, c.width, c.height);
  return c;
}
const canvasToBlob = (c, type, q) => new Promise(res => c.toBlob(res, type, q));

// ---------- OCR ----------
let worker = null;
let workerKey = '';
let idleTimer = null;
let progressCb = null;
let busy = false;
let ocrChain = Promise.resolve();
const exclusive = fn => { const r = ocrChain.then(fn); ocrChain = r.catch(() => {}); return r; };

function resetWorker() {
  if (worker) worker.terminate().catch(() => {});
  worker = null;
  workerKey = '';
}

async function getWorker(langs) {
  clearTimeout(idleTimer);
  const key = langs.join('+');
  if (worker && workerKey === key) return worker;
  if (worker) { await worker.terminate().catch(() => {}); worker = null; }
  const base = browser.runtime.getURL('lib/tesseract/');
  worker = await Tesseract.createWorker(key, 1, {
    workerPath: base + 'worker.min.js',
    corePath: base + 'core',
    langPath: base + 'lang',
    workerBlobURL: false,
    cacheMethod: 'none',
    logger: m => { if (progressCb && m.status === 'recognizing text') progressCb(m.progress); },
  });
  workerKey = key;
  return worker;
}

function scheduleIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(resetWorker, 3 * 60 * 1000); // освобождаем память через 3 минуты простоя
}

const cleanText = t => (t || '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

// Распознавание по очереди: два запроса не мешают друг другу.
function recognize(blob, langs, onProgress) {
  return exclusive(async () => {
    try {
      const w = await getWorker(langs);
      progressCb = onProgress || null;
      const { data } = await w.recognize(blob);
      return cleanText(data.text);
    } catch (e) {
      resetWorker();
      throw e;
    } finally {
      progressCb = null;
      scheduleIdle();
    }
  });
}

async function ocrLangs() {
  const { settings } = await Store.load();
  return settings.ocrLangs.length ? settings.ocrLangs : ['eng'];
}

async function runOcr(tabId, getSource, page) {
  if (busy) { status(tabId, T('status.busy'), 'error'); return; }
  busy = true;
  let src = null;
  try {
    const langs = await ocrLangs();
    await status(tabId, T('status.preparing'), 'info', 0);
    src = await getSource();
    const blob = await prepareBlob(src.img, src.sx, src.sy, src.sw, src.sh);
    const text = await recognize(blob, langs, p => status(tabId, T('status.recognizing'), 'info', p));
    if (!text) {
      await status(tabId, T('status.noText'), 'error');
    } else {
      await status(tabId, T('status.done'), 'done');
      await sendToTab(tabId, { type: 'open-panel', text, source: 'ocr', page });
    }
  } catch (e) {
    console.error('OCR error', e);
    await status(tabId, T('status.ocrFail', { err: e && e.message ? e.message : e }), 'error');
  } finally {
    if (src && src.cleanup) src.cleanup();
    busy = false;
  }
}

// ---------- скриншоты ----------
// Снимок ждёт сохранения в памяти; в IndexedDB он попадает, только когда вы нажали «Сохранить».
const pending = new Map(); // id -> { blob, ocrText, ocrDone, noteId, timer }

async function runShot(tabId, getSource, page) {
  let src = null;
  try {
    src = await getSource();
    const blob = await canvasToBlob(renderCrop(src, 1920), 'image/webp', 0.9);
    const previewUrl = renderCrop(src, 900).toDataURL('image/jpeg', 0.8);
    const ocrBlob = await prepareBlob(src.img, src.sx, src.sy, src.sw, src.sh);
    if (src.cleanup) src.cleanup();
    src = null;

    const id = crypto.randomUUID();
    const entry = { blob, ocrText: '', ocrDone: false, noteId: null, timer: null };
    entry.timer = setTimeout(() => { if (!entry.noteId) pending.delete(id); }, 15 * 60 * 1000);
    pending.set(id, entry);
    await sendToTab(tabId, { type: 'open-panel', source: 'image', text: '', previewUrl, pendingId: id, page });

    // Текст со снимка нужен только для подбора категории и поиска; ошибка распознавания снимок не ломает.
    const langs = await ocrLangs();
    let text = '';
    try { text = await recognize(ocrBlob, langs); } catch (e) { console.warn('OCR для снимка не удался', e); }
    entry.ocrText = text;
    entry.ocrDone = true;
    sendToTab(tabId, { type: 'image-text', id, text });
    if (entry.noteId) {
      if (text) await Store.updateNote(entry.noteId, { ocrText: text });
      clearTimeout(entry.timer);
      pending.delete(id);
    }
  } catch (e) {
    console.error('Screenshot error', e);
    if (src && src.cleanup) src.cleanup();
    await status(tabId, T('status.shotFail', { err: e && e.message ? e.message : e }), 'error');
  }
}

async function saveNote(note) {
  const n = { ...note };
  let entry = null;
  if (n.pendingId) {
    entry = pending.get(n.pendingId);
    if (!entry) throw new Error(T('err.pendingGone'));
    n.imageId = crypto.randomUUID();
    n.source = 'image';
    n.ocrText = entry.ocrText;
    await ImgDB.put(n.imageId, entry.blob);
  }
  const saved = await Store.saveNote(n);
  if (entry) {
    entry.noteId = saved.id;
    if (entry.ocrDone) { clearTimeout(entry.timer); pending.delete(n.pendingId); }
  }
  return { ok: true, category: saved.category };
}

// ---------- сообщения от страниц ----------
browser.runtime.onMessage.addListener((msg, sender) => {
  switch (msg.type) {
    case 'get-state':
      return Store.load().then(d => ({ categories: d.categories, lastCategory: d.lastCategory }));

    case 'suggest':
      return Store.load().then(d =>
        Categorizer.suggest(
          { text: msg.text, extra: msg.extra, title: msg.title, url: msg.url },
          { notes: d.notes, categories: d.categories, uncat: UNCAT }));

    case 'save-note':
      return saveNote(msg.note);

    case 'discard-pending': {
      const e = pending.get(msg.id);
      if (e && !e.noteId) { clearTimeout(e.timer); pending.delete(msg.id); }
      return Promise.resolve({ ok: true });
    }

    case 'region': {
      const tab = sender.tab;
      const getSource = () => captureSource(tab.windowId, msg.rect, msg.dpr);
      if (msg.mode === 'shot') runShot(tab.id, getSource, msg.page);
      else runOcr(tab.id, getSource, msg.page);
      return Promise.resolve({ ok: true });
    }

    case 'popup-region':
      return browser.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
        if (tab) sendToTab(tab.id, { type: 'start-region', mode: msg.mode || 'ocr' });
        return { ok: true };
      });

    case 'popup-shot-visible':
      return browser.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
        if (tab) setTimeout(() => runShot(tab.id, () => captureSource(tab.windowId), { url: tab.url, title: tab.title }), 250);
        return { ok: true };
      });
  }
});
