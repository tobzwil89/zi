// Abgleich zwischen Geräten über ein geheimes GitHub-Gist.
// Datei zi-lernstand.json: Lernstand (Kartenzustände, Bewertungen, Stapel-Einstellungen, Erinnerungen, Liste der Decks).
// Dazu pro importiertem Deck eine Datei zi-stapel-….txt (Inhalt gzip + base64, ohne Bilder und Ton).
// Regel beim Zusammenführen: Pro Karte gewinnt der neuere Stand (Feld mod), Bewertungen werden vereinigt.
const Sync = (() => {
  const API = "https://api.github.com";
  const FILE = "zi-lernstand.json";
  const STATE = ["isNew", "step", "ivl", "ease", "due", "lapses", "reps", "relearn", "mod"];
  const DECK = ["newPerDay", "goal", "shuffle", "ankiStyle", "mod"];
  const BUILTIN = "deck:HSK 1 (neu)"; // auf jedem Gerät eingebaut, wird nicht hochgeladen
  let running = null, timer = null, deckActions = { install: [], remove: [] };

  const cfg = () => Store.mem.kv.sync || null;
  const enabled = () => !!cfg()?.gistId;
  const pick = (o, keys) => Object.fromEntries(keys.filter(k => k in o).map(k => [k, o[k]]));
  // Welcher Kartenstand ist aktueller? Zuerst der Zeitstempel. Fehlt er (Stände aus der Zeit vor dem Abgleich),
  // gewinnt der Stand, auf dem überhaupt gelernt wurde, und dann der mit mehr Wiederholungen.
  const rank = c => c ? [c.mod || 0, c.isNew ? 0 : 1, c.reps || 0] : [0, 0, 0];
  const newer = (a, b) => { const x = rank(a), y = rank(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

  // --- Decks als Dateien im Gist ---
  const fnv = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const deckFile = id => "zi-stapel-" + fnv(id).toString(36) + ".txt";
  async function pack(obj) {
    const buf = new Uint8Array(await new Response(new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  async function unpack(text) {
    const bytes = Uint8Array.from(atob(text.trim()), ch => ch.charCodeAt(0));
    return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
  }
  function bundle(id) {
    const M = Store.mem, d = M.decks.get(id), cards = [], notes = {}, notetypes = {};
    for (const [cid, c] of M.cards) if (c.deck === id) { cards.push([cid, c.note, c.ord, c.pos || 0]); notes[c.note] = M.notes.get(c.note); }
    for (const n of Object.values(notes)) if (n && !notetypes[n.nt]) notetypes[n.nt] = M.notetypes.get(n.nt);
    return { id, deck: { name: d.name, created: d.created, newPerDay: d.newPerDay, goal: d.goal, shuffle: d.shuffle, ankiStyle: d.ankiStyle }, notetypes, notes, cards };
  }
  async function install(b) {
    const M = Store.mem, w = [], now = Date.now();
    for (const [id, nt] of Object.entries(b.notetypes)) if (nt) w.push(["notetypes", id, nt]);
    for (const [id, n] of Object.entries(b.notes)) if (n) w.push(["notes", id, n]);
    for (const [cid, note, ord, pos] of b.cards) {
      const old = M.cards.get(cid);
      w.push(["cards", cid, { ...(old || SRS.fresh()), deck: b.id, note, ord, pos, created: old?.created || now }]);
    }
    w.push(["decks", b.id, { ...b.deck, ...(M.decks.get(b.id) || {}) }]);
    await Store.write(w);
  }
  const manifest = () => structuredClone(Store.mem.kv.deckFiles || {});
  // Nach einem Import: Deck zum Hochladen vormerken und gleich abgleichen
  async function deckImported(decks) {
    const m = manifest(), now = Date.now();
    for (const d of decks) if (d.id !== BUILTIN) m[d.id] = { file: deckFile(d.id), name: d.name, mod: now, dirty: true };
    await Store.write([["kv", "deckFiles", m]]);
    quiet();
  }
  async function deckDeleted(id, name) {
    if (id === BUILTIN) return;
    const m = manifest();
    m[id] = { file: deckFile(id), name, mod: Date.now(), deleted: true };
    await Store.write([["kv", "deckFiles", m]]);
    quiet();
  }

  async function gh(path, opts = {}, token = cfg()?.token) {
    const r = await fetch(API + path, {
      cache: "no-store", // immer der aktuelle Stand, nie aus dem Browser-Speicher
      ...opts,
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", ...(opts.body ? { "Content-Type": "application/json" } : {}) },
    });
    if (r.status === 401) throw new Error("Der Schlüssel ist ungültig oder abgelaufen.");
    if (r.status === 403 || r.status === 404) throw new Error("Der Schlüssel darf keine Gists bearbeiten. Beim Erstellen „gist“ ankreuzen.");
    if (!r.ok) throw new Error(`GitHub antwortet mit Fehler ${r.status}.`);
    return r.json();
  }

  // Was dieses Gerät weiß, plus gemerkte Stände für Karten, deren Deck hier (noch) nicht importiert ist
  function payload() {
    const M = Store.mem, extra = M.kv.syncExtra || { cards: {}, decks: {} };
    const cards = { ...extra.cards }, decks = { ...extra.decks };
    for (const [id, c] of M.cards) if (!c.isNew || c.mod) cards[id] = pick(c, STATE);
    for (const [id, d] of M.decks) decks[id] = pick(d, DECK);
    // Erinnerungen: ein Eintrag pro Gerät (Push-Adresse, Uhrzeit, Zeitzone), gelesen vom Erinnerungsdienst (GitHub Action)
    const push = { ...(M.kv.pushOthers || {}) };
    if (M.kv.push && M.kv.deviceId) push[M.kv.deviceId] = M.kv.push;
    const deckFiles = Object.fromEntries(Object.entries(M.kv.deckFiles || {}).map(([id, e]) => [id, pick(e, ["file", "name", "mod", "deleted"])]));
    return { app: "zi", v: 1, cards, decks, settings: M.kv.settings || {}, push, deckFiles, log: M.kv.log || {}, revlog: [...M.revlog.values()] };
  }

  // Fremden Stand einarbeiten. Gibt zurück, ob dieses Gerät etwas hat, das dem anderen fehlt.
  async function merge(remote) {
    const M = Store.mem, w = [];
    const extra = structuredClone(M.kv.syncExtra || { cards: {}, decks: {} });
    let localNewer = false;

    for (const [id, r] of Object.entries(remote.cards || {})) {
      const l = M.cards.get(id);
      if (!l) { if (!newer(extra.cards[id], r)) extra.cards[id] = r; continue; }
      if (newer(r, l)) w.push(["cards", id, { ...l, ...r }]);
    }
    for (const [id, c] of M.cards) {
      if (c.isNew && !c.mod) continue;
      if (newer(c, remote.cards?.[id])) localNewer = true;
    }
    for (const [id, r] of Object.entries(remote.decks || {})) {
      const l = M.decks.get(id);
      if (!l) { extra.decks[id] = r; continue; }
      if ((r.mod || 0) > (l.mod || 0)) w.push(["decks", id, { ...l, ...r }]);
      else if ((l.mod || 0) > (r.mod || 0)) localNewer = true;
    }
    const rs = remote.settings || {}, ls = M.kv.settings || {};
    if ((rs.mod || 0) > (ls.mod || 0)) w.push(["kv", "settings", rs]);
    else if ((ls.mod || 0) > (rs.mod || 0)) localNewer = true;

    const others = { ...(M.kv.pushOthers || {}) };
    for (const [id, r] of Object.entries(remote.push || {})) {
      if (id === M.kv.deviceId) continue; // für dieses Gerät gilt der Stand hier
      if ((r.mod || 0) >= (others[id]?.mod || 0)) others[id] = r;
    }
    w.push(["kv", "pushOthers", others]);
    if (M.kv.push && (M.kv.push.mod || 0) > (remote.push?.[M.kv.deviceId]?.mod || 0)) localNewer = true;

    // Altes Tagesprotokoll: pro Tag und Stapel gilt die größere Zahl
    const log = structuredClone(M.kv.log || {});
    let logChanged = false;
    for (const [day, r] of Object.entries(remote.log || {})) {
      const l = log[day] || (log[day] = { reviews: 0, decks: {} });
      if ((r.reviews || 0) > (l.reviews || 0)) { l.reviews = r.reviews; logChanged = true; }
      for (const [d, n] of Object.entries(r.decks || {})) if (n > (l.decks[d] || 0)) { l.decks[d] = n; logChanged = true; }
    }
    if (logChanged) w.push(["kv", "log", log]);
    for (const [day, l] of Object.entries(M.kv.log || {})) {
      const r = remote.log?.[day];
      if (!r || (l.reviews || 0) > (r.reviews || 0) || Object.entries(l.decks || {}).some(([d, n]) => n > (r.decks?.[d] || 0))) { localNewer = true; break; }
    }

    // Liste der Decks: pro Deck gewinnt der neuere Eintrag. Daraus folgt, was hier zu übernehmen oder zu löschen ist.
    const m = manifest();
    deckActions = { install: [], remove: [] };
    for (const [id, r] of Object.entries(remote.deckFiles || {})) {
      const l = m[id];
      if (!l || (r.mod || 0) > (l.mod || 0)) m[id] = { ...r };
      else if ((l.mod || 0) > (r.mod || 0) || l.dirty) localNewer = true;
    }
    for (const id of Object.keys(m)) if (!remote.deckFiles?.[id]) localNewer = true;
    for (const [id, e] of Object.entries(m)) {
      if (e.deleted && M.decks.has(id)) deckActions.remove.push(id);
      if (!e.deleted && !e.dirty && !M.decks.has(id)) deckActions.install.push(id);
    }
    w.push(["kv", "deckFiles", m]);

    const remoteKeys = new Set();
    for (const e of remote.revlog || []) {
      const key = e[0] + "|" + e[1];
      remoteKeys.add(key);
      if (!M.revlog.has(key)) w.push(["revlog", key, e]);
    }
    for (const key of M.revlog.keys()) if (!remoteKeys.has(key)) { localNewer = true; break; }

    w.push(["kv", "syncExtra", extra]);
    await Store.write(w);
    return localNewer;
  }

  // Nach einem Import: gemerkte Stände auf die neuen Karten übertragen
  async function applyExtra() {
    const M = Store.mem, extra = M.kv.syncExtra;
    if (!extra) return;
    const w = [], left = { cards: { ...extra.cards }, decks: { ...extra.decks } };
    for (const [id, r] of Object.entries(extra.cards)) {
      const l = M.cards.get(id);
      if (!l) continue;
      if (newer(r, l)) w.push(["cards", id, { ...l, ...r }]);
      delete left.cards[id];
    }
    for (const [id, r] of Object.entries(extra.decks)) {
      const l = M.decks.get(id);
      if (!l) continue;
      if ((r.mod || 0) > (l.mod || 0)) w.push(["decks", id, { ...l, ...r }]);
      delete left.decks[id];
    }
    w.push(["kv", "syncExtra", left]);
    await Store.write(w);
  }

  const fileText = async f => f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
  async function pull() {
    const g = await gh(`/gists/${cfg().gistId}`);
    const f = g.files[FILE];
    return { files: g.files, data: f ? JSON.parse(await fileText(f)) : null };
  }
  const push = files => gh(`/gists/${cfg().gistId}`, { method: "PATCH", body: JSON.stringify({ files }) });

  async function setStatus(ok, msg, installed = []) {
    await Store.write([["kv", "sync", { ...cfg(), last: ok ? Date.now() : cfg().last, error: ok ? null : msg }]]);
    document.dispatchEvent(new CustomEvent("zi-synced", { detail: { ok, msg, installed } }));
  }

  function run() {
    if (!enabled() || !navigator.onLine) return Promise.resolve(false);
    if (running) return running;
    running = (async () => {
      try {
        const { files, data } = await pull();
        let changed = data ? await merge(data) : true;
        const M = Store.mem, installed = [];

        // Decks von anderen Geräten übernehmen oder löschen
        for (const id of deckActions.install) {
          const e = M.kv.deckFiles[id], f = files[e.file];
          if (!f) continue;
          await install(await unpack(await fileText(f)));
          installed.push(e.name);
        }
        for (const id of deckActions.remove) await deleteDeckLocal(id);
        await applyExtra();

        // Eigene Decks hochladen: neu importierte und solche, die noch nie hochgeladen wurden
        const out = {}, m = manifest();
        for (const [id, d] of M.decks) {
          if (id === BUILTIN || (m[id] && !m[id].dirty && !m[id].deleted)) continue;
          const file = deckFile(id);
          out[file] = { content: await pack(bundle(id)) };
          m[id] = { file, name: d.name, mod: m[id]?.dirty ? m[id].mod : Date.now() };
        }
        for (const e of Object.values(m)) if (e.deleted && files[e.file]) out[e.file] = null; // Datei gelöschter Decks entfernen
        if (Object.keys(out).length) { await Store.write([["kv", "deckFiles", m]]); changed = true; }

        if (changed) await push({ ...out, [FILE]: { content: JSON.stringify(payload()) } });
        await setStatus(true, null, installed);
        return true;
      } catch (e) {
        await setStatus(false, e.message || String(e));
        throw e;
      } finally { running = null; }
    })();
    return running;
  }
  const quiet = () => run().catch(() => {});
  // Nach einer Bewertung: spätestens 15 s später hochladen, auch wenn ohne Pause weitergelernt wird
  function soon() { if (enabled() && !timer) timer = setTimeout(() => { timer = null; quiet(); }, 15000); }

  // Erstes Verbinden: vorhandenes Lernstand-Gist suchen, sonst eines anlegen
  async function connect(token) {
    token = token.trim();
    const user = await gh("/user", {}, token);
    let gist = null;
    for (let page = 1; page <= 10 && !gist; page++) {
      const list = await gh(`/gists?per_page=100&page=${page}`, {}, token);
      gist = list.find(g => g.files && g.files[FILE]);
      if (list.length < 100) break;
    }
    if (!gist) gist = await gh("/gists", { method: "POST", body: JSON.stringify({
      description: "Zì – Lernstand (wird von der App verwaltet)", public: false,
      files: { [FILE]: { content: JSON.stringify(payload()) } } }) }, token);
    await Store.write([["kv", "sync", { token, gistId: gist.id, user: user.login, last: null }]]);
    await run();
    return user.login;
  }
  const disconnect = () => Store.write([["kv", "sync", null]]);

  addEventListener("online", quiet);
  addEventListener("focus", quiet);
  document.addEventListener("visibilitychange", quiet);

  return { connect, disconnect, run, quiet, soon, enabled, cfg, applyExtra, deckImported, deckDeleted, _merge: merge, _payload: payload, _pack: pack, _unpack: unpack, _bundle: bundle };
})();
