// Import von Anki-Decks (.apkg / .colpkg): altes Format (collection.anki2 / .anki21) und neues (collection.anki21b, zstd).
const Apkg = (() => {
  const SQL_JS = "https://cdn.jsdelivr.net/npm/sql.js@1.12.0/dist/";
  const FZSTD = "https://cdn.jsdelivr.net/npm/fzstd@0.1.1/umd/index.js";

  const loadScript = src => new Promise((res, rej) => {
    const s = document.createElement("script"); s.src = src; s.onload = res;
    s.onerror = () => rej(new Error("Konnte " + src + " nicht laden (keine Internetverbindung?)"));
    document.head.append(s);
  });
  let sqlPromise;
  const getSql = () => sqlPromise ||= loadScript(SQL_JS + "sql-wasm.js").then(() => initSqlJs({ locateFile: f => SQL_JS + f }));
  const zstd = async bytes => { if (!window.fzstd) await loadScript(FZSTD); return fzstd.decompress(bytes); };

  // --- ZIP lesen (ohne Bibliothek) ---
  async function readZip(buf) {
    const v = new DataView(buf), u8 = new Uint8Array(buf);
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error("Das ist keine gültige .apkg-Datei.");
    const count = v.getUint16(eocd + 10, true);
    let p = v.getUint32(eocd + 16, true);
    const files = new Map(), dec = new TextDecoder();
    for (let i = 0; i < count; i++) {
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
      const nLen = v.getUint16(p + 28, true), xLen = v.getUint16(p + 30, true), cLen = v.getUint16(p + 32, true);
      const local = v.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nLen));
      files.set(name, async () => {
        const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
        const raw = u8.subarray(start, start + size);
        if (method === 0) return raw;
        if (method !== 8) throw new Error("Unbekannte Kompression in der Datei.");
        const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        return new Uint8Array(await new Response(stream).arrayBuffer());
      });
      p += 46 + nLen + xLen + cLen;
    }
    return files;
  }

  // --- Minimaler Protobuf-Leser (nur was wir brauchen) ---
  function pb(bytes) {
    const out = []; let i = 0;
    const varint = () => { let r = 0, s = 0, b; do { b = bytes[i++]; r += (b & 0x7f) * 2 ** s; s += 7; } while (b & 0x80); return r; };
    while (i < bytes.length) {
      const key = varint(), field = Math.floor(key / 8), wire = key & 7;
      if (wire === 0) out.push([field, varint()]);
      else if (wire === 2) { const len = varint(); out.push([field, bytes.subarray(i, i + len)]); i += len; }
      else if (wire === 1) i += 8; else if (wire === 5) i += 4; else break;
    }
    return out;
  }
  const pbStr = (bytes, field) => { const f = pb(bytes).find(([n, v]) => n === field && v instanceof Uint8Array); return f ? new TextDecoder().decode(f[1]) : ""; };

  const rows = (db, sql) => { const r = db.exec(sql)[0]; return r ? r.values : []; };

  async function parse(file, onStep) {
    onStep("Datei wird entpackt …");
    const zip = await readZip(await file.arrayBuffer());
    let dbBytes, mediaNames = {}, compressedMedia = false;
    if (zip.has("collection.anki21b")) {
      onStep("Neues Anki-Format wird entpackt …");
      dbBytes = await zstd(await zip.get("collection.anki21b")());
      compressedMedia = true;
      if (zip.has("media")) {
        const entries = pb(await zstd(await zip.get("media")())).filter(([n]) => n === 1);
        entries.forEach(([, e], i) => mediaNames[i] = pbStr(e, 1));
      }
    } else {
      const name = zip.has("collection.anki21") ? "collection.anki21" : "collection.anki2";
      if (!zip.has(name)) throw new Error("In der Datei ist keine Anki-Sammlung.");
      dbBytes = await zip.get(name)();
      if (zip.has("media")) mediaNames = JSON.parse(new TextDecoder().decode(await zip.get("media")()) || "{}");
    }

    onStep("Datenbank wird gelesen …");
    const SQL = await getSql();
    const db = new SQL.Database(dbBytes);
    const tables = rows(db, "select name from sqlite_master where type='table'").map(r => r[0]);
    const models = new Map(), decks = new Map();

    if (tables.includes("notetypes")) {
      for (const [id, name, config] of rows(db, "select id, name, config from notetypes"))
        models.set(id, { name, cloze: pb(config).some(([n, v]) => n === 1 && v === 1), css: pbStr(config, 3), fields: [], tmpls: [] });
      for (const [ntid, ord, name] of rows(db, "select ntid, ord, name from fields order by ntid, ord")) models.get(ntid)?.fields.push(name);
      for (const [ntid, ord, name, config] of rows(db, "select ntid, ord, name, config from templates order by ntid, ord"))
        models.get(ntid)?.tmpls.push({ name, ord, q: pbStr(config, 1), a: pbStr(config, 2) });
      for (const [id, name] of rows(db, "select id, name from decks")) decks.set(id, name.replace(/\x1f/g, "::"));
    } else {
      const [m, d] = rows(db, "select models, decks from col")[0];
      for (const [id, x] of Object.entries(JSON.parse(m)))
        models.set(+id, { name: x.name, cloze: x.type === 1, css: x.css || "",
          fields: x.flds.sort((a, b) => a.ord - b.ord).map(f => f.name),
          tmpls: x.tmpls.sort((a, b) => a.ord - b.ord).map(t => ({ name: t.name, ord: t.ord, q: t.qfmt, a: t.afmt })) });
      for (const [id, x] of Object.entries(JSON.parse(d))) decks.set(+id, x.name);
    }

    const notes = rows(db, "select id, guid, mid, flds from notes").map(([id, guid, mid, flds]) =>
      ({ id, guid, mid, fields: flds.split("\x1f").map(Render.fixRadicals) }));
    const cards = rows(db, "select nid, did, ord, due, type from cards").map(([nid, did, ord, due, type]) => ({ nid, did, ord, due: type === 0 ? due : 1e12 + nid }));
    db.close();

    // Medien, die in den Karten vorkommen
    const used = new Set();
    const allText = notes.map(n => n.fields.join(" ")).join(" ") + [...models.values()].map(m => m.tmpls.map(t => t.q + t.a).join("")).join("");
    for (const [, f] of allText.matchAll(/\[sound:([^\]]+)\]/g)) used.add(f);
    for (const [, f] of allText.matchAll(/src=["']?([^"' >]+)/g)) used.add(decodeURIComponent(f));
    const media = [];
    for (const [idx, name] of Object.entries(mediaNames)) {
      if (!used.has(name) || !zip.has(String(idx))) continue;
      media.push({ name, load: async () => { const b = await zip.get(String(idx))(); return compressedMedia ? zstd(b) : b; } });
    }
    return { models, decks, notes, cards, media };
  }

  // In den Speicher übernehmen. IDs hängen an der Notiz-GUID: ein erneuter Import behält den Lernstand.
  async function importFile(file, onStep) {
    const { models, decks, notes, cards, media } = await parse(file, onStep);
    const M = Store.mem, writes = [], now = Date.now();
    const noteById = new Map(notes.map(n => [n.id, n]));
    const deckIds = new Map();
    const deckCount = new Map();

    cards.sort((a, b) => a.due - b.due || a.nid - b.nid || a.ord - b.ord); // Reihenfolge wie im Deck (Anki: Position neuer Karten)
    let pos = 0;
    for (const c of cards) {
      pos++;
      const note = noteById.get(c.nid), model = note && models.get(note.mid);
      if (!model) continue;
      const deckName = decks.get(c.did) || "Importiert";
      const deckId = "deck:" + deckName;
      deckIds.set(deckId, deckName);
      deckCount.set(deckId, (deckCount.get(deckId) || 0) + 1);
      const cardId = `anki:${note.guid}:${c.ord}`;
      const old = M.cards.get(cardId);
      writes.push(["cards", cardId, { ...(old || SRS.fresh()), deck: deckId, note: "anki:" + note.guid, ord: c.ord, pos, created: old?.created || now }]);
    }
    for (const n of notes)
      writes.push(["notes", "anki:" + n.guid, { nt: "nt:" + n.mid, fields: n.fields }]);
    for (const [id, m] of models)
      writes.push(["notetypes", "nt:" + id, m]);
    for (const [id, name] of deckIds) {
      const old = M.decks.get(id);
      writes.push(["decks", id, old ? { ...old, name } : { name, created: now, newPerDay: 20, ankiStyle: false }]);
    }

    onStep(`Speichere ${cards.length} Karten …`);
    await Store.write(writes);
    for (let i = 0; i < media.length; i++) {
      if (i % 20 === 0) onStep(`Medien ${i + 1} von ${media.length} …`);
      const bytes = await media[i].load();
      const blob = new Blob([bytes], { type: mimeOf(media[i].name) });
      await Store.write([...deckIds.keys()].map(d => ["media", d + "/" + media[i].name, blob]));
    }
    return { decks: [...deckIds].map(([id, name]) => ({ id, name, count: deckCount.get(id) })), media: media.length };
  }

  function mimeOf(name) {
    const ext = name.split(".").pop().toLowerCase();
    return { mp3: "audio/mpeg", ogg: "audio/ogg", wav: "audio/wav", m4a: "audio/mp4", jpg: "image/jpeg", jpeg: "image/jpeg",
      png: "image/png", gif: "image/gif", svg: "image/svg+xml", webp: "image/webp" }[ext] || "application/octet-stream";
  }

  return { importFile };
})();
