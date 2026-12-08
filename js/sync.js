// Abgleich zwischen Geräten über ein geheimes GitHub-Gist.
// Synchronisiert wird nur der Lernstand (Kartenzustände, Bewertungen, Stapel-Einstellungen), nicht die Decks selbst.
// Regel beim Zusammenführen: Pro Karte gewinnt der neuere Stand (Feld mod), Bewertungen werden vereinigt.
const Sync = (() => {
  const API = "https://api.github.com";
  const FILE = "zi-lernstand.json";
  const STATE = ["isNew", "step", "ivl", "ease", "due", "lapses", "reps", "relearn", "mod"];
  const DECK = ["newPerDay", "shuffle", "ankiStyle", "mod"];
  let running = null, timer = null;

  const cfg = () => Store.mem.kv.sync || null;
  const enabled = () => !!cfg()?.gistId;
  const pick = (o, keys) => Object.fromEntries(keys.filter(k => k in o).map(k => [k, o[k]]));

  async function gh(path, opts = {}, token = cfg()?.token) {
    const r = await fetch(API + path, {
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
    return { app: "zi", v: 1, cards, decks, settings: M.kv.settings || {}, push, revlog: [...M.revlog.values()] };
  }

  // Fremden Stand einarbeiten. Gibt zurück, ob dieses Gerät etwas hat, das dem anderen fehlt.
  async function merge(remote) {
    const M = Store.mem, w = [];
    const extra = structuredClone(M.kv.syncExtra || { cards: {}, decks: {} });
    let localNewer = false;

    for (const [id, r] of Object.entries(remote.cards || {})) {
      const l = M.cards.get(id);
      if (!l) { if ((r.mod || 0) >= (extra.cards[id]?.mod || 0)) extra.cards[id] = r; continue; }
      if ((r.mod || 0) > (l.mod || 0)) w.push(["cards", id, { ...l, ...r }]);
    }
    for (const [id, c] of M.cards) {
      if (c.isNew && !c.mod) continue;
      if ((c.mod || 0) > (remote.cards?.[id]?.mod || 0)) localNewer = true;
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
      if ((r.mod || 0) > (l.mod || 0)) w.push(["cards", id, { ...l, ...r }]);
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

  async function pull() {
    const g = await gh(`/gists/${cfg().gistId}`);
    const f = g.files[FILE];
    if (!f) return null;
    const text = f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
    return JSON.parse(text);
  }
  const push = data => gh(`/gists/${cfg().gistId}`, { method: "PATCH", body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify(data) } } }) });

  async function setStatus(ok, msg) {
    await Store.write([["kv", "sync", { ...cfg(), last: ok ? Date.now() : cfg().last, error: ok ? null : msg }]]);
    document.dispatchEvent(new CustomEvent("zi-synced", { detail: { ok, msg } }));
  }

  function run() {
    if (!enabled() || !navigator.onLine) return Promise.resolve(false);
    if (running) return running;
    running = (async () => {
      try {
        const remote = await pull();
        const changedHere = remote ? await merge(remote) : true;
        await applyExtra();
        if (changedHere) await push(payload());
        await setStatus(true);
        return true;
      } catch (e) {
        await setStatus(false, e.message || String(e));
        throw e;
      } finally { running = null; }
    })();
    return running;
  }
  const quiet = () => run().catch(() => {});
  function soon() { clearTimeout(timer); if (enabled()) timer = setTimeout(quiet, 15000); }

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
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") { clearTimeout(timer); quiet(); } else quiet(); });

  return { connect, disconnect, run, quiet, soon, enabled, cfg, applyExtra, _merge: merge, _payload: payload };
})();
