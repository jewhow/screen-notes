/* Хранилище заметок (browser.storage.local). Используется фоновой страницей и страницей «Notes». Требует shared/i18n.js (UNCAT). */
const Store = (() => {
  const DEFAULT_SETTINGS = { ocrLangs: ['rus', 'eng', 'slk'], showSelectionButton: true, lang: 'en', theme: 'system' };
  const LEGACY_UNCAT = 'Без категории'; // так категория называлась в первой версии
  const UNCAT_ALIASES = new Set(['без категории', 'uncategorized', UNCAT]);
  const HEX = /^#[0-9a-f]{6}$/i;
  const cleanName = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const fixName = c => (c === LEGACY_UNCAT ? UNCAT : c);

  let chain = Promise.resolve();
  function serial(fn) {
    const run = chain.then(fn);
    chain = run.catch(() => {});
    return run;
  }

  async function load() {
    const d = await browser.storage.local.get({ notes: [], categories: [], settings: {}, lastCategory: null, categoryColors: {}, categoryIcons: {} });
    for (const n of d.notes) n.category = fixName(n.category);
    let categories = [...new Set(d.categories.map(fixName))].filter(c => c !== UNCAT);
    for (const n of d.notes) if (n.category && n.category !== UNCAT && !categories.includes(n.category)) categories.push(n.category);
    categories = [UNCAT, ...categories];
    const colors = {};
    for (const [k, v] of Object.entries(d.categoryColors || {})) if (HEX.test(v)) colors[fixName(k)] = v;
    const icons = {};
    for (const [k, v] of Object.entries(d.categoryIcons || {})) if (typeof v === 'string' && /^[a-z-]{1,40}$/.test(v)) icons[fixName(k)] = v;
    return {
      notes: d.notes,
      categories,
      colors,
      icons,
      settings: { ...DEFAULT_SETTINGS, ...d.settings },
      lastCategory: fixName(d.lastCategory),
    };
  }

  // Без учёта регистра: «python» и «Python» — одна категория. «Uncategorized»/«Без категории» — всегда «без категории».
  function resolveCategory(categories, name) {
    const clean = cleanName(name);
    if (!clean || UNCAT_ALIASES.has(clean.toLowerCase())) return UNCAT;
    const low = clean.toLowerCase();
    return categories.find(c => c.toLowerCase() === low) || clean;
  }

  function saveNote(n) {
    return serial(async () => {
      const d = await load();
      const category = resolveCategory(d.categories, n.category);
      if (!d.categories.includes(category)) d.categories.push(category);
      const note = {
        id: crypto.randomUUID(),
        text: String(n.text || '').trim(),
        category,
        url: n.url || '',
        title: String(n.title || '').slice(0, 200),
        source: n.source === 'ocr' ? 'ocr' : n.source === 'image' ? 'image' : 'text',
        createdAt: Date.now(),
      };
      if (n.imageId) note.imageId = n.imageId;
      if (n.ocrText) note.ocrText = String(n.ocrText).slice(0, 20000);
      d.notes.unshift(note);
      await browser.storage.local.set({ notes: d.notes, categories: d.categories, lastCategory: category });
      return note;
    });
  }

  function updateNote(id, patch) {
    return serial(async () => {
      const d = await load();
      const note = d.notes.find(n => n.id === id);
      if (!note) return;
      if (typeof patch.text === 'string' && (patch.text.trim() || note.imageId)) note.text = patch.text.trim();
      if (typeof patch.ocrText === 'string') note.ocrText = patch.ocrText.slice(0, 20000);
      if (patch.category != null) {
        note.category = resolveCategory(d.categories, patch.category);
        if (!d.categories.includes(note.category)) d.categories.push(note.category);
      }
      await browser.storage.local.set({ notes: d.notes, categories: d.categories });
    });
  }

  function deleteNote(id) {
    return serial(async () => {
      const d = await load();
      const gone = d.notes.find(n => n.id === id);
      if (gone && gone.imageId && typeof ImgDB !== 'undefined') await ImgDB.remove(gone.imageId).catch(() => {});
      await browser.storage.local.set({ notes: d.notes.filter(n => n.id !== id) });
    });
  }

  function addCategory(name, appearance = {}) {
    return serial(async () => {
      const d = await load();
      const category = resolveCategory(d.categories, name);
      if (!d.categories.includes(category)) d.categories.push(category);
      const colors = { ...d.colors };
      const icons = { ...d.icons };
      if (appearance && HEX.test(appearance.color || '')) colors[category] = appearance.color.toLowerCase();
      if (appearance && typeof appearance.icon === 'string' && /^[a-z-]{1,40}$/.test(appearance.icon)) icons[category] = appearance.icon;
      await browser.storage.local.set({ categories: d.categories, categoryColors: colors, categoryIcons: icons });
      return category;
    });
  }

  function renameCategory(oldName, newName) {
    return serial(async () => {
      const d = await load();
      if (oldName === UNCAT || !cleanName(newName)) return oldName;
      const target = resolveCategory(d.categories.filter(c => c !== oldName), newName);
      for (const n of d.notes) if (n.category === oldName) n.category = target;
      const categories = d.categories.filter(c => c !== oldName);
      if (!categories.includes(target)) categories.push(target);
      const lastCategory = d.lastCategory === oldName ? target : d.lastCategory;
      const colors = { ...d.colors };
      if (colors[oldName] && !colors[target]) colors[target] = colors[oldName];
      delete colors[oldName];
      const icons = { ...d.icons };
      if (icons[oldName] && !icons[target]) icons[target] = icons[oldName];
      delete icons[oldName];
      await browser.storage.local.set({ notes: d.notes, categories, lastCategory, categoryColors: colors, categoryIcons: icons });
      return target;
    });
  }

  function deleteCategory(name) {
    return serial(async () => {
      const d = await load();
      if (name === UNCAT) return;
      for (const n of d.notes) if (n.category === name) n.category = UNCAT;
      const colors = { ...d.colors };
      delete colors[name];
      const icons = { ...d.icons };
      delete icons[name];
      await browser.storage.local.set({
        notes: d.notes,
        categories: d.categories.filter(c => c !== name),
        lastCategory: d.lastCategory === name ? null : d.lastCategory,
        categoryColors: colors,
        categoryIcons: icons,
      });
    });
  }

  // color: строка вида #rrggbb или null (вернуть автоматический цвет)
  function setCategoryColor(name, color) {
    return serial(async () => {
      const d = await load();
      const colors = { ...d.colors };
      if (color && HEX.test(color)) colors[name] = color.toLowerCase();
      else delete colors[name];
      await browser.storage.local.set({ categoryColors: colors });
    });
  }

  function setCategoryIcon(name, icon) {
    return serial(async () => {
      const d = await load();
      const icons = { ...d.icons };
      if (typeof icon === 'string' && /^[a-z-]{1,40}$/.test(icon)) icons[name] = icon;
      else delete icons[name];
      await browser.storage.local.set({ categoryIcons: icons });
    });
  }

  function setSettings(patch) {
    return serial(async () => {
      const d = await load();
      await browser.storage.local.set({ settings: { ...d.settings, ...patch } });
    });
  }

  return { load, saveNote, updateNote, deleteNote, addCategory, renameCategory, deleteCategory, setCategoryColor, setCategoryIcon, setSettings, cleanName };
})();
