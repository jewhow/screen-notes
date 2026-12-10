/* Подсказка категории. Работает локально, без сети и без ИИ-сервисов:
   сравнивает слова новой заметки со словами уже сохранённых заметок и названиями категорий.
   Если ничего похожего нет — предлагает новую категорию по самому характерному слову. */
const Categorizer = (() => {
  const STOP = new Set((
    'и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только ее её мне было вот от меня еще ещё нет о из ему теперь когда даже ну вдруг ли если уже или ни быть был него до вас нибудь опять уж вам ведь там потом себя ничего ей может они тут где есть надо ней для мы тебя их чем была сам чтоб без будто чего раз тоже себе под будет тогда кто этот того потому этого какой совсем ним здесь этом один почти мой тем чтобы нее сейчас были куда зачем всех никогда можно при два об другой хоть после над больше тот через эти нас про всего них какая много разве три эту моя свою этой перед иногда лучше чуть том такой им более всегда конечно всю между это также который которые которая которого свой своих ' +
    'the and for are but not you all any can had her was one our out has have this that with from they been were will would there their what about which when your said each she how its into than them then these some could other more also only over such very just like ' +
    'html htm php index www com http https aspx ale aby ako aj alebo ani bez bol bola boli bolo byť cez čo ešte ich iba jej jeho keď kde ktorá ktoré ktorý len medzi nie než nad pod pre pri sme som sú tak tam tieto toto tým už vám viac tiež'
  ).split(/\s+/).filter(Boolean));

  const CYR = /\p{Script=Cyrillic}/u;
  // Грубая «основа» слова: общий префикс, чтобы «роутер/роутера», «network/networks» совпадали.
  const stem = w => w.slice(0, CYR.test(w) ? 4 : 5);
  const tfw = tf => (tf >= 1 ? 1 + Math.log(tf) : tf);

  function tokenize(text) {
    const words = String(text || '').toLowerCase().match(/\p{L}+/gu) || [];
    return words.filter(w => w.length >= 3 && !STOP.has(w));
  }

  // parts: [[текст, вес], ...] → Map(основа → {tf, forms})
  function vectorize(parts) {
    const m = new Map();
    for (const [text, weight] of parts) {
      for (const raw of tokenize(text)) {
        const s = stem(raw);
        let e = m.get(s);
        if (!e) m.set(s, (e = { tf: 0, forms: new Map() }));
        e.tf += weight;
        e.forms.set(raw, (e.forms.get(raw) || 0) + 1);
      }
    }
    return m;
  }

  // Самая частая форма слова; при равенстве — самая короткая (ближе к начальной форме).
  function bestForm(entry) {
    let best = null;
    for (const [w, c] of entry.forms) {
      if (!best || c > best.c || (c === best.c && w.length < best.w.length)) best = { w, c };
    }
    return best.w;
  }

  const hostOf = url => {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
  };
  // Слова из пути адреса (…/wiki/Raspberry_Pi) — часто сама тема страницы.
  const urlWords = url => {
    try { return decodeURIComponent(new URL(url).pathname).replace(/[-_/.+]+/g, ' '); } catch { return ''; }
  };
  const capitalize = s => s.charAt(0).toUpperCase() + s.slice(1);

  const EXISTING_MIN = 0.15; // с этого значения считаем, что категория подходит
  const ALT_MIN = 0.07;      // с этого значения показываем как запасной вариант

  function suggest(input, data) {
    const notes = (data.notes || []).slice(0, 500);
    const categories = data.categories || [];
    const uncat = data.uncat;

    const q = vectorize([[input.text, 1], [input.extra, 0.8], [input.title, 0.6], [urlWords(input.url), 0.4]]);
    if (q.size === 0) return { kind: 'none', suggestions: [] };

    // «Документы»: каждая заметка и каждое название категории.
    const docs = [];
    for (const n of notes) {
      if (n.category === uncat) continue;
      docs.push({ cat: n.category, isName: false, vec: vectorize([[n.text, 1], [n.ocrText, 0.8], [n.title, 0.6], [urlWords(n.url), 0.4]]), host: hostOf(n.url) });
    }
    for (const c of categories) {
      if (c !== uncat) docs.push({ cat: c, isName: true, vec: vectorize([[c, 3]]), host: '' });
    }

    const df = new Map();
    for (const d of docs) for (const s of d.vec.keys()) df.set(s, (df.get(s) || 0) + 1);
    const N = docs.length;
    const idf = s => Math.log(1 + (N + 1) / ((df.get(s) || 0) + 1));

    const wq = new Map();
    let nq = 0;
    for (const [s, e] of q) {
      const w = tfw(e.tf) * idf(s);
      wq.set(s, w);
      nq += w * w;
    }
    nq = Math.sqrt(nq);

    const cosine = vec => {
      let dot = 0, nd = 0;
      for (const [s, e] of vec) {
        const w = tfw(e.tf) * idf(s);
        nd += w * w;
        const a = wq.get(s);
        if (a) dot += a * w;
      }
      return nd && nq ? dot / (Math.sqrt(nd) * nq) : 0;
    };

    const host = hostOf(input.url);
    const byCat = new Map();
    for (const d of docs) {
      let c = byCat.get(d.cat);
      if (!c) byCat.set(d.cat, (c = { name: d.cat, notes: [], nameScore: 0, best: null, bestScore: 0, hostHit: false }));
      const sc = cosine(d.vec);
      if (d.isName) c.nameScore = Math.max(c.nameScore, sc);
      else c.notes.push(sc);
      if (sc > c.bestScore) { c.bestScore = sc; c.best = d; }
      if (host && d.host === host) c.hostHit = true;
    }

    const ranked = [];
    for (const c of byCat.values()) {
      const top = c.notes.sort((a, b) => b - a).slice(0, 3);
      const fromNotes = top.length ? 0.65 * top[0] + 0.35 * (top.reduce((a, b) => a + b, 0) / top.length) : 0;
      const score = Math.max(c.nameScore, fromNotes) + (c.hostHit ? 0.05 : 0);
      const why = [];
      if (c.best) {
        const shared = [...q.keys()].filter(s => c.best.vec.has(s)).sort((a, b) => wq.get(b) - wq.get(a));
        for (const s of shared.slice(0, 3)) why.push(bestForm(q.get(s)));
      }
      ranked.push({ name: c.name, isNew: false, score: Math.round(score * 100) / 100, why });
    }
    ranked.sort((a, b) => b.score - a.score);

    // Название для новой категории — самое характерное слово заметки.
    let pick = null;
    for (const [s, e] of q) {
      const sc = e.tf + Math.min(bestForm(e).length, 12) / 100;
      if (!pick || sc > pick.sc) pick = { s, e, sc };
    }
    const newName = capitalize(bestForm(pick.e));
    const clash = categories.some(c => c.toLowerCase() === newName.toLowerCase());
    const newChip = clash ? null : { name: newName, isNew: true, score: 0, why: [] };

    const existing = ranked.filter(r => r.score >= ALT_MIN).slice(0, 3);
    const strong = existing.length > 0 && existing[0].score >= EXISTING_MIN;

    if (strong) {
      const list = existing.slice();
      if (newChip && existing[0].score < 0.3) list.push(newChip);
      return { kind: 'existing', suggestions: list };
    }
    const list = [];
    if (newChip) list.push(newChip);
    list.push(...existing);
    return { kind: newChip ? 'new' : (existing.length ? 'existing' : 'none'), suggestions: list };
  }

  return { suggest, tokenize };
})();

if (typeof module !== 'undefined') module.exports = Categorizer;
