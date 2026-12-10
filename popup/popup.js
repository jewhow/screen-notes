const $ = id => document.getElementById(id);

I18n.init().then(() => I18n.applyStatic());
function applyTheme(settings) {
  const theme = settings?.theme;
  document.documentElement.dataset.theme = ['light', 'dark'].includes(theme) ? theme : 'system';
}
browser.storage.local.get('settings').then(d => applyTheme(d.settings)).catch(() => {});
browser.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.settings) applyTheme(changes.settings.newValue);
});

$('region').addEventListener('click', async () => {
  await browser.runtime.sendMessage({ type: 'popup-region', mode: 'ocr' });
  window.close();
});

$('shot').addEventListener('click', async () => {
  await browser.runtime.sendMessage({ type: 'popup-region', mode: 'shot' });
  window.close();
});

$('shotfull').addEventListener('click', async () => {
  await browser.runtime.sendMessage({ type: 'popup-shot-visible' });
  window.close();
});

$('selection').addEventListener('click', async () => {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    try { await browser.tabs.sendMessage(tab.id, { type: 'save-current-selection' }, { frameId: 0 }); } catch (e) { /* страница недоступна */ }
  }
  window.close();
});

$('open').addEventListener('click', async () => {
  await browser.tabs.create({ url: browser.runtime.getURL('notes/notes.html') });
  window.close();
});

browser.storage.local.get({ notes: [] }).then(d => { $('count').textContent = String(d.notes.length); });
browser.commands.getAll().then(cmds => {
  for (const c of cmds) {
    if (c.name === 'ocr-region') $('k-region').textContent = c.shortcut || '';
    if (c.name === 'shot-region') $('k-shot').textContent = c.shortcut || '';
    if (c.name === 'save-selection') $('k-selection').textContent = c.shortcut || '';
  }
});
