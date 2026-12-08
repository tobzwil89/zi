// Speicher: IndexedDB. Alles außer Medien wird beim Start in den Speicher geladen.
const Store = (() => {
  const STORES = ["kv", "decks", "notetypes", "notes", "cards", "media", "revlog"];
  let idb;
  const mem = { kv: {}, decks: new Map(), notetypes: new Map(), notes: new Map(), cards: new Map(), revlog: new Map() };

  function open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open("zi-app", 2);
      r.onupgradeneeded = () => STORES.forEach(s => { if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); });
      r.onsuccess = () => { idb = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  }
  const tx = (store, mode = "readonly") => idb.transaction(store, mode).objectStore(store);
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  async function loadAll() {
    for (const s of ["decks", "notetypes", "notes", "cards", "revlog"]) {
      const os = tx(s);
      const [keys, vals] = await Promise.all([req(os.getAllKeys()), req(os.getAll())]);
      keys.forEach((k, i) => mem[s].set(k, vals[i]));
    }
    const os = tx("kv");
    const [keys, vals] = await Promise.all([req(os.getAllKeys()), req(os.getAll())]);
    keys.forEach((k, i) => mem.kv[k] = vals[i]);
  }

  // Mehrere Einträge in einer Transaktion schreiben: [[store, key, value|null], ...]
  function write(entries) {
    if (!entries.length) return Promise.resolve();
    const stores = [...new Set(entries.map(e => e[0]))];
    const t = idb.transaction(stores, "readwrite");
    for (const [s, k, v] of entries) {
      if (v === null) { t.objectStore(s).delete(k); if (s === "kv") delete mem.kv[k]; else if (mem[s]) mem[s].delete(k); }
      else { t.objectStore(s).put(v, k); if (s === "kv") mem.kv[k] = v; else if (mem[s]) mem[s].set(k, v); }
    }
    return new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  }

  const urlCache = new Map();
  async function mediaUrl(deckId, name) {
    const key = deckId + "/" + name;
    if (urlCache.has(key)) return urlCache.get(key);
    const blob = await req(tx("media").get(key));
    const url = blob ? URL.createObjectURL(blob) : null;
    urlCache.set(key, url);
    return url;
  }
  async function clearMedia(deckId) {
    const keys = await req(tx("media").getAllKeys());
    await write(keys.filter(k => k.startsWith(deckId + "/")).map(k => ["media", k, null]));
  }

  return { open, loadAll, write, mem, mediaUrl, clearMedia };
})();
