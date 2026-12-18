// Zì – Oberfläche und Ablauf
const M = Store.mem;
const $ = s => document.querySelector(s);
const view = $("#view");
const esc = Render.esc;
const HSK_DECK = "deck:HSK 1 (neu)";

// ---------- Einstellungen und Protokoll ----------
const settings = () => ({ autoSpeak: true, rate: 0.85, examples: true, ...(M.kv.settings || {}) });
const saveSettings = s => Store.write([["kv", "settings", { ...s, mod: Date.now() }]]).then(Sync.soon);
// Bewertungsprotokoll: ein Eintrag pro Bewertung [Zeit, Karten-ID, Note (0 = vorgestellt), Abstand in Tagen, Stapel, neu?]
// Dazu das alte Tagesprotokoll (kv.log) aus der Zeit vor dem Protokoll.
function todayLog() {
  const start = SRS.dayStart(), t = { reviews: 0, decks: {} };
  for (const e of M.revlog.values()) if (e[0] >= start) { t.reviews++; if (e[5]) t.decks[e[4]] = (t.decks[e[4]] || 0) + 1; }
  const old = (M.kv.log || {})[SRS.dayKey()];
  if (old) {
    t.reviews = Math.max(t.reviews, old.reviews || 0);
    for (const [d, n] of Object.entries(old.decks || {})) t.decks[d] = Math.max(t.decks[d] || 0, n);
  }
  return t;
}
function reviewDays() { // Tag → Anzahl Bewertungen
  const days = new Map();
  for (const e of M.revlog.values()) { const k = SRS.dayKey(e[0]); days.set(k, (days.get(k) || 0) + 1); }
  for (const [k, v] of Object.entries(M.kv.log || {})) if (v.reviews) days.set(k, Math.max(days.get(k) || 0, v.reviews));
  return days;
}
function streak() {
  const days = reviewDays();
  let n = 0, d = SRS.dayStart();
  if (!days.get(SRS.dayKey(d))) d -= SRS.DAY; // heute noch nicht gelernt: Serie bis gestern zählen
  while (days.get(SRS.dayKey(d))) { n++; d -= SRS.DAY; }
  return n;
}

// ---------- Erster Start: HSK 1 als fertiges Deck ----------
async function seed() {
  if (M.kv.seeded) return;
  const w = [];
  w.push(["notetypes", "nt:hsk1", {
    name: "HSK 1", cloze: false, css: "", fields: ["Hanzi", "Pinyin", "Deutsch"],
    tmpls: [
      { name: "Lesen", ord: 0, q: `{{Hanzi}}<span class="py">{{Pinyin}}</span>`, a: `{{FrontSide}}<hr id=answer>{{Deutsch}}` },
      { name: "Hören", ord: 1, q: `{{tts zh_CN:Hanzi}}<p class="hint-text">Was hörst du?</p>`, a: `{{Hanzi}}<span class="py">{{Pinyin}}</span><hr id=answer>{{Deutsch}}` },
    ],
  }]);
  w.push(["decks", HSK_DECK, { name: "HSK 1 (neu)", created: Date.now(), newPerDay: 15, ankiStyle: false }]);
  for (const x of WORDS) {
    w.push(["notes", "hsk1:" + x.id, { nt: "nt:hsk1", fields: [x.hanzi, x.pinyin, x.de] }]);
    for (const ord of [0, 1]) w.push(["cards", `hsk1:${x.id}:${ord}`, { ...SRS.fresh(), deck: HSK_DECK, note: "hsk1:" + x.id, ord, pos: x.id * 2 + ord, created: Date.now() }]);
  }
  w.push(["kv", "seeded", true]);
  await Store.write(w);
}

// ---------- Warteschlange ----------
const sibling0 = id => id.replace(/:\d+$/, ":0");
function eligibleNew(id, c) {
  if (c.ord === 0) return true;
  const s = M.cards.get(sibling0(id));
  return !s || s.ivl > 0; // Rückseiten-Karten erst, wenn die erste Karte der Notiz sitzt
}
// Stichtag: Bis zu diesem Datum soll alles sitzen. Neue Karten kommen bis GOAL_BUFFER Tage davor,
// danach nur noch Wiederholungen. Das Tagespensum ergibt sich aus dem, was noch übrig ist,
// und passt sich an, wenn ein Tag ausfällt oder mehr gelernt wurde.
const GOAL_BUFFER = 4;
function newPlan(deck, newAll, doneNew, now = Date.now()) {
  const fixed = { perDay: deck?.newPerDay ?? 20, auto: false };
  if (!deck?.goal || !/^\d{4}-\d{2}-\d{2}$/.test(deck.goal)) return fixed;
  const today = SRS.dayStart(now);
  const goal = SRS.dayStart(new Date(deck.goal + "T12:00:00").getTime());
  if (goal < today) return fixed; // Stichtag vorbei: wieder feste Zahl
  const last = goal - GOAL_BUFFER * SRS.DAY; // letzter Tag mit neuen Karten
  const end = last >= today ? last : goal;  // Puffer schon angebrochen: bis zum Stichtag selbst verteilen
  const daysLeft = Math.round((end - today) / SRS.DAY) + 1;
  const remaining = newAll + doneNew; // Stand zu Beginn des Tages
  return { perDay: Math.ceil(remaining / daysLeft), auto: true, remaining, daysLeft, last: end, late: last < today };
}
function deckStats(deckId, now = Date.now()) {
  const deck = M.decks.get(deckId);
  const doneNew = todayLog().decks[deckId] || 0;
  const r = { total: 0, learned: 0, newAll: 0, learn: 0, learnSoon: 0, review: 0, newIds: [], reviewIds: [], learnIds: [] };
  const end = SRS.dayStart(now) + SRS.DAY;
  for (const [id, c] of M.cards) {
    if (c.deck !== deckId) continue;
    r.total++;
    if (c.isNew) { r.newAll++; if (eligibleNew(id, c)) r.newIds.push(id); continue; }
    if (c.ivl > 0 && !c.relearn) { r.learned++; if (c.due < end) { r.review++; r.reviewIds.push(id); } }
    else { r.learnIds.push(id); if (c.due <= now) r.learn++; else if (c.due < end) r.learnSoon++; }
  }
  r.plan = newPlan(deck, r.newAll, doneNew, now);
  const limit = Math.max(0, r.plan.perDay - doneNew);
  const key = deck?.shuffle === false
    ? id => M.cards.get(id).pos || 0
    : id => hash(id + SRS.dayKey(now)); // gemischt, aber den ganzen Tag über gleich
  // HSK-Deck: zuerst die Wörter, die man in China am meisten braucht; innerhalb der Stufe gemischt
  const tier = id => { const w = Didaktik.wordId(M.cards.get(id).note); return w === null ? 2 : Didaktik.tier(w); };
  r.newIds = r.newIds.map(id => [tier(id), key(id), id]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
  // Verwechslungsgefahr: Ein Wort kommt erst neu dazu, wenn sein „Partner“ (z. B. 买/卖) schon sitzt,
  // also mindestens einmal nach einem Tag gewusst wurde. Kurz vor dem Stichtag gilt die Sperre nicht mehr.
  if (!(r.plan.auto && (r.plan.late || r.plan.daysLeft <= 2))) {
    const picked = new Set();
    r.newIds = r.newIds.filter(id => {
      const c = M.cards.get(id), w = Didaktik.wordId(c.note);
      if (w === null || c.ord !== 0) return true;
      const blocked = Didaktik.partners(w).some(p => {
        if (picked.has(p.id)) return true;
        const pc = M.cards.get(`hsk1:${p.id}:0`);
        return pc && !pc.isNew && (pc.ivl < 3 || pc.relearn);
      });
      if (!blocked) picked.add(w);
      return !blocked;
    });
  }
  r.newIds = r.newIds.slice(0, limit);
  r.newToday = r.newIds.length;
  r.doneNew = doneNew;
  return r;
}
const allDecks = () => [...M.decks.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name, "de"));

function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ---------- Router ----------
function route() {
  const h = location.hash.slice(1) || "/";
  const [, page, arg] = h.split("/");
  document.querySelectorAll("[data-tab]").forEach(a => a.classList.toggle("on",
    a.dataset.tab === (["search", "settings", "stats", "tippen"].includes(page) ? page : "home")));
  closeStudy();
  document.querySelector(".sheet")?.remove();
  if (page === "deck") deckView(decodeURIComponent(arg));
  else if (page === "study") startStudy(decodeURIComponent(arg || ""));
  else if (page === "test") startStudy(decodeURIComponent(arg || ""), true);
  else if (page === "search") searchView();
  else if (page === "settings") settingsView();
  else if (page === "stats") statsView();
  else if (page === "tippen") Tippen.view();
  else homeView();
  window.scrollTo(0, 0);
}
addEventListener("hashchange", route);

// ---------- Startseite ----------
function greeting() {
  const h = new Date().getHours();
  return h < 11 ? "Guten Morgen" : h < 18 ? "Guten Tag" : "Guten Abend";
}
function homeView() {
  const decks = allDecks().map(([id, d]) => ({ id, d, s: deckStats(id) }));
  const due = decks.reduce((a, x) => a + x.s.review + x.s.learn, 0);
  const fresh = decks.reduce((a, x) => a + x.s.newToday, 0);
  const total = due + fresh;
  const limit = decks.reduce((a, x) => a + x.s.plan.perDay, 0);
  const t = todayLog();
  const sk = streak();
  const line = total
    ? `Heute warten ${total} ${total === 1 ? "Karte" : "Karten"}: ${due} ${due === 1 ? "Wiederholung" : "Wiederholungen"} und ${fresh} neue.`
    : decks.length ? "Für heute ist alles gelernt. Morgen geht es weiter." : "Importiere ein Anki-Deck, um loszulegen.";
  view.innerHTML = `
    <div class="head">
      <div>
        <h1>${greeting()}</h1>
        <p class="lede">${line}</p>
      </div>
      ${total ? `<a class="btn" href="#/study/all">Jetzt lernen</a>` : ""}
    </div>
    <div class="grid">
      <div class="tile s3"><span class="label">Fällig</span><span class="value num">${due}</span><span class="cap">Wiederholungen heute</span></div>
      <div class="tile s3"><span class="label">Neu</span><span class="value num">${fresh}</span><span class="cap">noch frei von ${limit} am Tag</span></div>
      <div class="tile s3"><span class="label">Heute gelernt</span><span class="value num">${t.reviews}</span><span class="cap">${t.reviews === 1 ? "Karte" : "Karten"} bewertet</span></div>
      <div class="tile s3"><span class="label">Serie</span><span class="value num">${sk}</span><span class="cap">${sk === 1 ? "Tag" : "Tage"} in Folge</span></div>

      <section class="panel s8 fill">
        <div class="panel-head">
          <h2>Stapel <span class="chip num">${decks.length}</span></h2>
        </div>
        <div class="rows">
          ${decks.length ? decks.map(({ id, d, s }) => `
            <a class="row" href="#/deck/${encodeURIComponent(id)}">
              <div class="main"><div class="name">${esc(d.name)}</div><div class="sub num">${s.total} Karten · ${s.learned} gelernt</div></div>
              <div class="counts num">
                <span><b>${s.newToday}</b><small>neu</small></span>
                <span class="${s.review + s.learn ? "due" : ""}"><b>${s.review + s.learn}</b><small>fällig</small></span>
              </div>
            </a>`).join("") : `<div class="empty">Noch keine Stapel. Importiere eine .apkg-Datei aus Anki.</div>`}
        </div>
        <div class="add"><button id="import">+ Anki-Deck importieren (.apkg)</button></div>
      </section>
      <section class="panel s4 fill">
        <div class="panel-head"><h2>Nächste 7 Tage</h2></div>
        ${forecast(null)}
        <p class="note">Wiederholungen pro Tag, über alle Stapel. Neue Karten sind nicht mitgezählt.</p>
      </section>
    </div>`;
  $("#import").onclick = pickImport;
}

function forecast(deckId) {
  const start = SRS.dayStart(), days = Array(7).fill(0);
  for (const c of M.cards.values()) {
    if (c.isNew || (deckId && c.deck !== deckId)) continue;
    const i = Math.max(0, Math.floor((c.due - start) / SRS.DAY));
    if (i < 7) days[i]++;
  }
  const max = Math.max(...days, 1);
  if (days.every(n => n === 0)) return `<div class="bars flat">${days.map((n, i) => `<div class="bar ${i === 0 ? "today" : ""}"><b class="num">0</b><i></i><span>${i === 0 ? "Heute" : ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][new Date(start + i * SRS.DAY).getDay()]}</span></div>`).join("")}</div>
    <p class="note">Noch keine Wiederholungen geplant. Sie entstehen, sobald du neue Karten lernst.</p>`;
  const names = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  return `<div class="bars">${days.map((n, i) => `
    <div class="bar ${i === 0 ? "today" : ""}"><b class="num">${n}</b><i style="height:${Math.round(n / max * 100)}px"></i>
    <span>${i === 0 ? "Heute" : names[new Date(start + i * SRS.DAY).getDay()]}</span></div>`).join("")}</div>`;
}

// ---------- Stapel-Ansicht ----------
function noteState(noteId) {
  const c = M.cards.get(noteId + ":0");
  if (!c || c.isNew) return "n";
  return c.ivl >= 21 && !c.relearn ? "m" : "l";
}
function deckView(id) {
  const d = M.decks.get(id);
  if (!d) { location.hash = "#/"; return; }
  const s = deckStats(id);
  const noteIds = [...new Set([...M.cards.values()].filter(c => c.deck === id).sort((a, b) => (a.pos || 0) - (b.pos || 0)).map(c => c.note))];
  const wall = noteIds.map(n => ({ n, hz: Render.firstChinese(M.notes.get(n)?.fields.join(" ") || "") })).filter(x => x.hz);
  const counts = { n: 0, l: 0, m: 0 };
  wall.forEach(x => { x.st = noteState(x.n); counts[x.st]++; });
  const total = s.review + s.learn + s.newToday;
  view.innerHTML = `
    <div class="head">
      <div>
        <p class="lede" style="margin:0 0 8px"><a class="link" href="#/">← Alle Stapel</a></p>
        <h1>${esc(d.name)}</h1>
        <p class="lede num">${total ? `Heute: ${s.newToday} neu, ${s.review + s.learn} fällig.` : s.learnSoon ? `${s.learnSoon} Karten kommen heute noch einmal.` : "Für heute fertig."}</p>
      </div>
      ${total ? `<a class="btn" href="#/study/${encodeURIComponent(id)}">Lernen</a>` : ""}
    </div>
    <div class="grid">
      <div class="tile s3"><span class="label">Karten</span><span class="value num">${s.total}</span><span class="cap">${s.newAll} noch nie gesehen</span></div>
      <div class="tile s3"><span class="label">Gelernt</span><span class="value num">${s.learned}</span><span class="cap">aus der Lernphase heraus</span></div>
      <div class="tile s3"><span class="label">Neu heute</span><span class="value num">${s.doneNew}</span><span class="cap">von ${s.plan.perDay} ${s.plan.auto ? "laut Plan" : "erlaubt"}</span></div>
      <div class="tile s3"><span class="label">Im Lernen</span><span class="value num">${s.learnIds.length}</span><span class="cap">kurze Abstände</span></div>
      ${wall.length ? `
      <section class="panel s8">
        <div class="panel-head">
          <h2>Zeichenwand <span class="chip num">${wall.length}</span></h2>
          <div class="legend num"><span>${counts.n} neu</span><span class="l">${counts.l} im Lernen</span><span class="m">${counts.m} sitzen</span></div>
        </div>
        <div class="wall" id="wall">${wall.slice(0, 96).map(x => `<button class="${x.st} ${x.hz.length > 1 ? "w" + Math.min(x.hz.length, 3) : ""}" data-n="${esc(x.n)}">${esc(x.hz.slice(0, 3))}</button>`).join("")}</div>
        ${wall.length > 96 ? `<p><button class="link" id="wallAll">Alle ${wall.length} zeigen</button></p>` : ""}
      </section>` : ""}
      <section class="panel ${wall.length ? "s4" : "s12"}">
        <div class="panel-head"><h2>Nächste 7 Tage</h2></div>
        ${forecast(id)}
        <div class="field" style="margin-top:20px"><label for="goal">Alles können bis</label><input type="date" id="goal" value="${esc(d.goal || "")}"></div>
        ${planNote(s.plan)}
        <div class="field"><label for="npd">Neue Karten pro Tag</label><input type="number" id="npd" min="0" max="999" value="${s.plan.auto ? s.plan.perDay : d.newPerDay}" ${s.plan.auto ? "disabled" : ""}></div>
        ${testPanel(id, s)}
        <div class="field"><label for="shuffle">Neue Karten mischen</label><input type="checkbox" class="switch" id="shuffle" ${d.shuffle === false ? "" : "checked"}></div>
        <div class="field"><label for="anki">Original-Design aus Anki</label><input type="checkbox" class="switch" id="anki" ${d.ankiStyle ? "checked" : ""}></div>
        <p class="note">Aus: Karten erscheinen im Stil dieser App, Schriftgrößen und Farben aus dem Deck werden ignoriert.</p>
        <div class="field"><a class="link" href="#/search/${encodeURIComponent(id)}">Karten ansehen</a><button class="link danger" id="del">Stapel löschen</button></div>
      </section>
    </div>`;
  const wallEl = $("#wall");
  if (wallEl) wallEl.onclick = e => { const b = e.target.closest("button"); if (b) { speak(b.textContent); toast(meaning(b.dataset.n)); } };
  $("#wallAll")?.addEventListener("click", () => {
    wallEl.innerHTML = wall.map(x => `<button class="${x.st} ${x.hz.length > 1 ? "w" + Math.min(x.hz.length, 3) : ""}" data-n="${esc(x.n)}">${esc(x.hz.slice(0, 3))}</button>`).join("");
    $("#wallAll").remove();
  });
  const setDeck = patch => Store.write([["decks", id, { ...M.decks.get(id), ...patch, mod: Date.now() }]]).then(Sync.soon);
  $("#npd").onchange = e => setDeck({ newPerDay: Math.max(0, +e.target.value || 0) });
  $("#goal").onchange = e => setDeck({ goal: e.target.value || null }).then(() => deckView(id));
  $("#shuffle").onchange = e => setDeck({ shuffle: e.target.checked });
  $("#anki").onchange = e => setDeck({ ankiStyle: e.target.checked });
  $("#del").onclick = async () => {
    if (!confirm(`Stapel „${d.name}“ mit ${s.total} Karten und dem ganzen Lernstand löschen? Das lässt sich nicht rückgängig machen.`)) return;
    await deleteDeckLocal(id);
    Sync.deckDeleted(id, d.name); // auch auf den anderen Geräten löschen
    location.hash = "#/";
  };
}
function testPanel(id, s) {
  const t = M.kv["test:" + id], last = M.kv["testResult:" + id];
  const running = t && t.i < t.ids.length;
  const lastLine = last ? `Letzter Test am ${new Date(last.at).toLocaleDateString("de-DE")}: ${last.right} von ${last.total} gewusst (${Math.round(last.right / last.total * 100)} %).` : "";
  if (!s.learned && !running) return "";
  return `<div class="field" style="margin-top:12px"><label>Abschlusstest</label>
      <a class="btn small ${running ? "" : "secondary"}" href="#/test/${encodeURIComponent(id)}">${running ? `Weiter (${t.i}/${t.ids.length})` : "Starten"}</a></div>
    <p class="note">Fragt jede schon eingeführte Karte genau einmal ab, egal ob sie fällig ist. Was du nicht weißt, kommt sofort zurück in die Wiederholung. Du kannst jederzeit unterbrechen. ${lastLine}</p>`;
}
function planNote(p) {
  if (!p.auto) return `<p class="note">Mit einem Datum rechnet Zì das Tagespensum selbst aus.</p>`;
  const day = new Date(p.last).toLocaleDateString("de-DE", { weekday: "short", day: "numeric", month: "numeric" });
  if (!p.remaining) return `<p class="note">Alle Karten sind eingeführt. Bis zum Stichtag nur noch Wiederholungen.</p>`;
  return `<p class="note num">${p.remaining} neue Karten auf ${p.daysLeft} ${p.daysLeft === 1 ? "Tag" : "Tage"} bis ${day} verteilt, also ${p.perDay} am Tag.
    ${p.late ? "Der Puffer vor dem Stichtag ist schon angebrochen." : `Danach ${GOAL_BUFFER} Tage nur Wiederholungen.`} Fällt ein Tag aus, verteilt Zì den Rest neu.</p>`;
}
async function deleteDeckLocal(id) {
  const w = [["decks", id, null]];
  const notes = new Set();
  for (const [cid, c] of M.cards) if (c.deck === id) { w.push(["cards", cid, null]); notes.add(c.note); }
  for (const [, c] of M.cards) if (c.deck !== id) notes.delete(c.note);
  notes.forEach(n => w.push(["notes", n, null]));
  if (id === HSK_DECK) w.push(["kv", "seeded", true]);
  await Store.write(w);
  await Store.clearMedia(id);
}
function meaning(noteId) {
  const n = M.notes.get(noteId);
  if (!n) return "";
  return n.fields.map(f => Render.stripHtml(f).trim()).filter(Boolean).join(" · ").slice(0, 120);
}

// ---------- Lernen ----------
let S = null; // Sitzung
function startStudy(target, test = false) {
  const ids = target === "all" ? allDecks().map(([id]) => id) : [target];
  if (!ids.every(id => M.decks.has(id)) || (test && target === "all")) { location.hash = "#/"; return; }
  S = { ids, target, count: 0, revealed: false, cur: null, history: [], test: test ? testState(target) : null };
  const el = document.createElement("div");
  el.className = "study"; el.id = "study";
  el.innerHTML = `
    <div class="study-top">
      <button class="icon-btn" id="close" aria-label="Beenden"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <div class="deck" id="sdeck"></div>
      <div class="left num" id="sleft"></div>
      <button class="icon-btn" id="undo" aria-label="Rückgängig" disabled><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button>
    </div>
    <div class="stage"><div class="cardbox" id="cardbox"><div class="cardhost" id="host"></div></div></div>
    <div class="answer-bar" id="bar"></div>`;
  document.body.append(el);
  document.body.style.overflow = "hidden";
  $("#close").onclick = leaveStudy;
  $("#undo").onclick = undo;
  $("#cardbox").onclick = e => {
    const b = e.target.closest?.(".speak");
    if (b) { speakCurrent(); return; }
    if (!S.revealed && S.cur) reveal();
  };
  nextCard();
}
function leaveStudy() {
  Sync.quiet();
  location.hash = !S || S.target === "all" ? "#/" : "#/deck/" + encodeURIComponent(S.target);
}
function closeStudy() {
  $("#study")?.remove();
  document.body.style.overflow = "";
  S = null;
}

// ---------- Abschlusstest ----------
// Jede eingeführte Karte des Stapels einmal, gemischt. Stand wird gespeichert, damit man unterbrechen kann.
function testState(deckId) {
  const key = "test:" + deckId;
  let t = M.kv[key];
  if (!t || t.i >= t.ids.length) {
    const ids = [...M.cards.entries()].filter(([, c]) => c.deck === deckId && !c.isNew).map(([id]) => id);
    for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
    t = { ids, i: 0, wrong: [], started: Date.now() };
    Store.write([["kv", key, t]]);
  }
  return { key, deckId, t: structuredClone(t) };
}
async function testAnswer(ok) {
  if (!S?.cur || !S.revealed) return;
  const T = S.test, { id, c } = S.cur, now = Date.now();
  const w = [];
  if (!ok) {
    T.t.wrong.push(id);
    const next = { ...SRS.schedule(c, 1, now, true), mod: now };
    w.push(["cards", id, next], ["revlog", now + "|" + id, [now, id, 1, next.ivl, c.deck, 0]]);
  }
  T.t.i++;
  w.push(["kv", T.key, T.t]);
  if (T.t.i >= T.t.ids.length) w.push(["kv", "testResult:" + T.deckId, { at: now, total: T.t.ids.length, right: T.t.ids.length - T.t.wrong.length, wrong: T.t.wrong }]);
  await Store.write(w);
  Sync.soon();
  nextCard();
}
function testFinished() {
  const T = S.test, total = T.t.ids.length, wrong = T.t.wrong;
  const byOrd = o => { const all = T.t.ids.filter(id => id.endsWith(":" + o)); return [all.length - wrong.filter(id => id.endsWith(":" + o)).length, all.length]; };
  const [lr, lt] = byOrd(0), [hr, ht] = byOrd(1);
  const pct = total ? Math.round((total - wrong.length) / total * 100) : 0;
  const words = [...new Set(wrong.map(id => M.cards.get(id)?.note))].map(n => meaning(n)).filter(Boolean);
  const host = document.createElement("div");
  host.className = "cardhost"; host.id = "host";
  $("#host").replaceWith(host);
  $("#cardbox .speak")?.remove();
  host.innerHTML = `<div class="done test-result">
    <h1 class="num">${pct} %</h1>
    <p class="lede num">${total - wrong.length} von ${total} Karten gewusst. Lesen: ${lr}/${lt}, Hören: ${hr}/${ht}.</p>
    ${words.length ? `<p class="note">Kommen jetzt in die Wiederholung:</p><ul class="miss">${words.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="lede">Alles gewusst.</p>`}
  </div>`;
  $("#cardbox").onclick = null;
  $("#bar").innerHTML = `<a class="btn secondary" href="#/deck/${encodeURIComponent(T.deckId)}" style="width:100%;height:54px">Zum Stapel</a>`;
  S.cur = null;
}

function pickNext(now = Date.now()) {
  const stats = S.ids.map(id => deckStats(id, now));
  const learnNow = [], learnSoon = [], reviews = [], news = [];
  for (const s of stats) {
    for (const id of s.learnIds) { const c = M.cards.get(id); (c.due <= now ? learnNow : c.due <= now + 20 * SRS.MIN ? learnSoon : []).push(id); }
    reviews.push(...s.reviewIds); news.push(...s.newIds);
  }
  const byDue = (a, b) => M.cards.get(a).due - M.cards.get(b).due;
  learnNow.sort(byDue); learnSoon.sort(byDue); reviews.sort(byDue);
  S.left = { n: news.length, l: learnNow.length + learnSoon.length, r: reviews.length };
  if (learnNow.length) return learnNow[0];
  // Jede vierte Karte eine neue, solange beides da ist
  if (news.length && (!reviews.length || S.count % 4 === 3)) return news[0];
  if (reviews.length) return reviews[0];
  if (news.length) return news[0];
  return learnSoon[0] || null;
}

async function nextCard() {
  if (!S) return;
  let id;
  if (S.test) {
    const t = S.test.t;
    while (t.i < t.ids.length && !M.cards.has(t.ids[t.i])) t.i++; // gelöschte Karten überspringen
    id = t.ids[t.i];
    $("#sleft").innerHTML = `Abschlusstest · <b>${Math.min(t.i + 1, t.ids.length)}</b> von <b>${t.ids.length}</b>`;
    $("#undo").disabled = true;
    if (!id) return testFinished();
  } else {
    id = pickNext();
    $("#sleft").innerHTML = `<b>${S.left.n}</b> neu · <b>${S.left.l}</b> lernen · <b>${S.left.r}</b> fällig`;
    $("#undo").disabled = !S.history.length;
    if (!id) return finished();
  }
  const c = M.cards.get(id), note = M.notes.get(c.note), nt = note && M.notetypes.get(note.nt), deck = M.decks.get(c.deck);
  const tmpl = nt && (nt.cloze ? nt.tmpls[0] : nt.tmpls.find(t => t.ord === c.ord) || nt.tmpls[c.ord]);
  if (!tmpl) { // kaputte Karte überspringen
    await Store.write([["cards", id, { ...c, isNew: false, ivl: 3650, due: Date.now() + 3650 * SRS.DAY }]]);
    return nextCard();
  }
  const html = Render.card(nt, tmpl, note, { ord: c.ord, deck: deck.name });
  S.cur = { id, c, nt, deck, html };
  S.revealed = false;
  S.intro = !S.test && c.isNew && c.ord === 0; // Erste Karte eines Worts: erst vorstellen, nicht abfragen
  $("#sdeck").textContent = deck.name;
  if (S.intro) return introduce();
  await show("q");
  $("#bar").innerHTML = `<button class="btn" id="showA">Antwort zeigen</button>`;
  $("#showA").onclick = reveal;
  autoplay("q");
}
async function introduce() {
  S.revealed = true;
  await show("a");
  const tag = document.createElement("div");
  tag.className = "intro-tag"; tag.textContent = "Neues Wort";
  $("#cardbox").append(tag);
  $("#bar").innerHTML = `<div class="intro-bar">
    <button class="btn secondary" id="knownAlready">Kenne ich schon</button>
    <button class="btn" id="learnIt">Eingeprägt</button></div>`;
  $("#knownAlready").onclick = () => rate(4);
  $("#learnIt").onclick = () => rate("intro");
  autoplay("a");
}
function finished() {
  const t = todayLog();
  const host = document.createElement("div");
  host.className = "cardhost"; host.id = "host";
  $("#host").replaceWith(host);
  $("#cardbox .speak")?.remove();
  host.innerHTML = `<div class="done"><h1>Geschafft</h1><p class="lede num">${t.reviews} ${t.reviews === 1 ? "Karte" : "Karten"} heute gelernt. Morgen warten die nächsten.</p></div>`;
  $("#cardbox").onclick = null;
  $("#bar").innerHTML = `<a class="btn secondary" href="#/" style="width:100%;height:54px">Zur Übersicht</a>`;
  S.cur = null;
}

const CARD_CSS = `
:host { display: block; color: var(--text); }
.clean { font: 400 19px/1.55 var(--sans); text-align: center; overflow-wrap: anywhere; }
.clean p, .clean div { margin: 0; }
.clean.short { font-size: 34px; line-height: 1.3; }
.clean .hz { font-family: var(--han); font-size: var(--hz, 64px); line-height: 1.15; letter-spacing: 0.02em; }
.clean .hz { white-space: nowrap; }
.clean .hz + .hz { margin-left: .3em; }
.clean .py.more { display: inline; margin-left: .3em; }
.clean .py { display: block; font-size: 22px; color: var(--accent); margin-top: 10px; }
.clean hr#answer, .clean hr { border: 0; height: 0; margin: 28px auto; }
.clean .hint-text { color: var(--muted); font-size: 15px; margin-top: 14px; }
.clean img { max-width: 100%; height: auto; border-radius: 12px; }
.clean .cloze { color: var(--accent); font-weight: 600; }
.clean b, .clean strong { font-weight: 600; }
.say { display: inline-grid; place-items: center; width: 56px; height: 56px; border-radius: 999px; border: 0; background: var(--ground);
  color: var(--text); cursor: pointer; vertical-align: middle; margin: 4px; }
.clean > .say:first-child, .clean > p:first-child > .say:only-child { width: 96px; height: 96px; }
.say svg { width: 24px; height: 24px; }
details.hint { margin-top: 10px; color: var(--muted); font-size: 15px; }
.anki .say { width: 40px; height: 40px; }
.clean .vs { margin: 22px auto 0; max-width: 460px; font-size: 14px; line-height: 1.5; color: var(--muted); }
.vs b { color: var(--text); font-weight: 600; }
.vs .pz { font-family: var(--han); color: var(--text); }
.clean .ex { display: flex; gap: 12px; align-items: center; text-align: left; margin: 22px auto 0; max-width: 460px; padding: 14px 16px;
  border-radius: 16px; background: var(--ground); }
.ex .say-ex { flex: none; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 999px; border: 0;
  background: var(--surface); color: var(--text); cursor: pointer; }
.ex .say-ex svg { width: 18px; height: 18px; }
.clean .exhz { font-family: var(--han); font-size: 20px; line-height: 1.4; }
.clean .expy { font-size: 15px; color: var(--accent); margin-top: 2px; }
.clean .exde { font-size: 14px; color: var(--muted); margin-top: 2px; }
`;
async function show(side) {
  const { nt, deck, html } = S.cur;
  const clean = !deck.ankiStyle;
  const host = $("#host");
  host.innerHTML = "";
  const shadow = host.attachShadow ? (host.shadowRoot || host.attachShadow({ mode: "open" })) : host;
  shadow.innerHTML = "";
  const style = document.createElement("style");
  style.textContent = CARD_CSS + (clean ? "" : (nt.css || ""));
  const wrap = document.createElement("div");
  wrap.className = clean ? "clean" : "card anki";
  const src = side === "q" ? html.q : html.a;
  const n = Render.chineseCount(src);
  wrap.style.setProperty("--hz", n <= 2 ? "72px" : n <= 5 ? "56px" : n <= 12 ? "36px" : "26px");
  if (!n && Render.stripHtml(src).trim().length <= 40) wrap.classList.add("short"); // nur kurzer Text, z. B. Pinyin
  wrap.append(Render.prepare(src, { clean }));
  S.cur.ex = null;
  if (side === "a" && clean) wrap.insertAdjacentHTML("beforeend", extraBlock(S.cur.c));
  shadow.append(style, wrap);
  for (const img of wrap.querySelectorAll("img[src]")) {
    const name = decodeURIComponent(img.getAttribute("src"));
    if (/^(https?:|data:|blob:)/.test(name)) continue;
    const url = await Store.mediaUrl(S.cur.c.deck, name);
    if (url) img.src = url;
  }
  wrap.onclick = e => {
    const x = e.target.closest(".say-ex");
    if (x) { e.stopPropagation(); speak(x.dataset.say); return; }
    const b = e.target.closest(".say");
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.audio) playAudio(b.dataset.audio); else speak(b.dataset.say);
  };
  // Lautsprecher oben rechts, wenn Chinesisch auf der Karte steht und kein eigener Ton da ist
  $("#cardbox .speak")?.remove();
  $("#cardbox .intro-tag")?.remove();
  if (!wrap.querySelector(".say") && Render.firstChinese(src)) {
    const b = document.createElement("button");
    b.className = "icon-btn speak"; b.setAttribute("aria-label", "Vorlesen"); b.innerHTML = Render.SPEAKER;
    $("#cardbox").append(b);
  }
  S.wrap = wrap;
}
// Unter der Antwort: Verwechslungspartner, die schon eingeführt sind, und der Beispielsatz
function extraBlock(c) {
  const w = Didaktik.wordId(c.note);
  if (w === null) return "";
  let html = "";
  const ps = Didaktik.partners(w).filter(p => { const pc = M.cards.get(`hsk1:${p.id}:0`); return pc && !pc.isNew; });
  if (ps.length) {
    const same = ps.filter(p => p.same), other = ps.filter(p => !p.same);
    const item = p => { const x = Didaktik.word(p.id); return `<span class="pz">${esc(x.hanzi)}</span> ${esc(x.pinyin)} – ${esc(x.de)}`; };
    if (same.length) html += `<div class="vs"><b>Klingt genau gleich:</b> ${same.map(item).join("; ")}.${c.ord === 1 ? " Beim Hören zählt jede dieser Bedeutungen als richtig, erst der Satz entscheidet." : ""}</div>`;
    if (other.length) html += `<div class="vs"><b>Nicht verwechseln:</b> ${other.map(item).join("; ")}.</div>`;
  }
  const s = settings().examples ? Didaktik.sentence(w) : null;
  if (s) {
    S.cur.ex = s.hz;
    html += `<div class="ex"><button class="say-ex" data-say="${esc(s.hz)}" aria-label="Satz vorlesen">${Render.SPEAKER}</button>
      <div><div class="exhz">${esc(s.hz)}</div><div class="expy">${esc(s.py)}</div><div class="exde">${esc(s.de)}</div></div></div>`;
  }
  return html;
}
function speakSeq(texts) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  for (const t of texts.filter(Boolean)) {
    const u = new SpeechSynthesisUtterance(Render.fixRadicals(t));
    u.lang = "zh-CN"; u.rate = settings().rate; if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  }
}
function speakCurrent() {
  const src = S.revealed ? S.cur.html.a : S.cur.html.q;
  speak(Render.firstChinese(src));
}
function autoplay(side) {
  const st = settings();
  const sounds = [...S.wrap.querySelectorAll(".say:not(.say-ex)")];
  if (side === "a") { // nur Töne der Rückseite, die vorne noch nicht liefen
    if (S.cur.ex && st.autoSpeak) return speakSeq([Render.firstChinese(S.cur.html.a), S.cur.ex]);
    const q = S.cur.html.q;
    const fresh = sounds.filter(b => b.dataset.audio ? !q.includes(`[sound:${b.dataset.audio}]`) : !q.includes(`data-say="${esc(b.dataset.say)}"`));
    if (fresh.length) return play(fresh[0]);
    if (!sounds.length && st.autoSpeak) speak(Render.firstChinese(S.cur.html.a));
    return;
  }
  if (sounds.length) play(sounds[0]);
}
const play = b => b.dataset.audio ? playAudio(b.dataset.audio) : speak(b.dataset.say);

function reveal() {
  if (!S?.cur || S.revealed) return;
  S.revealed = true;
  show("a").then(() => autoplay("a"));
  const now = Date.now(), c = S.cur.c;
  const label = g => {
    const n = SRS.schedule(c, g, now);
    return n.step === -1 && !n.relearn ? SRS.fmt(n.ivl * SRS.DAY) : SRS.fmt(n.due - now);
  };
  if (S.test) {
    $("#bar").innerHTML = `<div class="rate three">
      <button class="g1" id="tNo">Nicht gewusst</button><span></span><button class="g3" id="tYes">Gewusst</button></div>`;
    $("#tNo").onclick = () => testAnswer(false);
    $("#tYes").onclick = () => testAnswer(true);
    return;
  }
  $("#bar").innerHTML = `<div class="rate three">
    ${[["Nicht gewusst", 1], ["Unsicher", 2], ["Sofort gewusst", 3]].map(([t, g]) =>
      `<button class="g${g}" data-g="${g}">${t}<small class="num">${label(g)}</small></button>`).join("")}</div>`;
  $("#bar").querySelectorAll("button").forEach(b => b.onclick = () => rate(+b.dataset.g));
}
async function rate(g) {
  if (!S?.cur || !S.revealed) return;
  const { id, c } = S.cur;
  const now = Date.now();
  const next = { ...(g === "intro" ? SRS.introduce(c, now) : SRS.schedule(c, g, now, true)), mod: now };
  const key = now + "|" + id;
  S.history.push({ id, c, key });
  S.count++;
  await Store.write([["cards", id, next], ["revlog", key, [now, id, g === "intro" ? 0 : g, next.ivl, c.deck, c.isNew ? 1 : 0]]]);
  Sync.soon();
  nextCard();
}
async function undo() {
  const h = S?.history.pop();
  if (!h) return;
  await Store.write([["cards", h.id, { ...h.c, mod: Date.now() }], ["revlog", h.key, null]]);
  S.count = Math.max(0, S.count - 1);
  nextCard();
}
document.addEventListener("keydown", e => {
  if (!S?.cur || e.target.matches("input")) return;
  if (e.code === "Space" || e.key === "Enter") { e.preventDefault(); S.intro ? rate("intro") : !S.revealed ? reveal() : S.test ? testAnswer(true) : rate(3); }
  else if (S.revealed && !S.intro && S.test && "12".includes(e.key)) testAnswer(e.key === "2");
  else if (S.revealed && !S.intro && !S.test && "123".includes(e.key)) rate(+e.key);
  else if (e.key === "p") speakCurrent();
  else if (e.key === "z" && !S.test) undo();
  else if (e.key === "Escape") leaveStudy();
});

// ---------- Ton ----------
let voice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter(v => /^zh[-_](CN|Hans)/i.test(v.lang) || v.lang === "zh");
  voice = vs.find(v => /Tingting|Ting-Ting|Yu-shu|Lilian/i.test(v.name)) || vs[0] || null;
}
if ("speechSynthesis" in window) { speechSynthesis.onvoiceschanged = pickVoice; pickVoice(); }
function speak(text) {
  if (!text || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(Render.fixRadicals(text));
  u.lang = "zh-CN"; u.rate = settings().rate; if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}
let audioEl;
async function playAudio(name) {
  const url = await Store.mediaUrl(S?.cur?.c.deck, name);
  if (!url) return;
  audioEl?.pause();
  audioEl = new Audio(url);
  audioEl.play().catch(() => {});
}

// ---------- Suchen ----------
function searchView(deckFilter) {
  const h = location.hash.split("/");
  deckFilter = h[2] ? decodeURIComponent(h[2]) : null;
  const d = deckFilter && M.decks.get(deckFilter);
  view.innerHTML = `
    <div class="head"><div>
      ${d ? `<p class="lede" style="margin:0 0 8px"><a class="link" href="#/deck/${encodeURIComponent(deckFilter)}">← ${esc(d.name)}</a></p>` : ""}
      <h1>${d ? "Karten" : "Suchen"}</h1>
    </div></div>
    <input class="search" id="q" type="search" placeholder="Zeichen, Pinyin oder Deutsch" autocomplete="off">
    <div class="list" id="list"></div>`;
  const notes = [];
  const seen = new Set();
  for (const c of M.cards.values()) {
    if (seen.has(c.note) || (deckFilter && c.deck !== deckFilter)) continue;
    seen.add(c.note);
    const n = M.notes.get(c.note); if (!n) continue;
    const text = n.fields.map(f => Render.stripHtml(f).replace(/\s+/g, " ").trim()).filter(Boolean);
    notes.push({ id: c.note, hz: Render.firstChinese(text.join(" ")), text, deck: c.deck, plain: plain(text.join(" ")) });
  }
  const render = () => {
    const q = plain($("#q").value.trim());
    const hits = (q ? notes.filter(n => n.plain.includes(q)) : notes);
    $("#list").innerHTML = hits.slice(0, 200).map(n => {
      const rest = n.text.map(t => t.replace(n.hz, "").trim()).filter(Boolean);
      return `<div class="item"><span class="dot ${noteState(n.id)}"></span>
        <span class="hzc" data-say="${esc(n.hz)}">${esc(n.hz || "–")}</span>
        <span class="tx">${esc(rest[0] || "")}${rest[1] ? `<br><span class="muted">${esc(rest.slice(1).join(" · "))}</span>` : ""}</span></div>`;
    }).join("") + (hits.length > 200 ? `<p class="note">${hits.length - 200} weitere Treffer, bitte genauer suchen.</p>` : "")
      + (!hits.length ? `<div class="empty">Nichts gefunden.</div>` : "");
  };
  $("#q").oninput = render;
  $("#list").onclick = e => { const s = e.target.closest("[data-say]"); if (s) speak(s.dataset.say); };
  render();
}
const plain = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "").toLowerCase();

// ---------- Einstellungen ----------
function settingsView() {
  const st = settings();
  view.innerHTML = `
    <div class="head"><div><h1>Einstellungen</h1></div></div>
    <div class="set">
      <div><h2>Aussprache</h2><p>Die App nutzt die chinesische Stimme deines Geräts.</p></div>
      <div class="panel">
        <div class="field"><label for="auto">Antwort automatisch vorlesen</label><input type="checkbox" class="switch" id="auto" ${st.autoSpeak ? "checked" : ""}></div>
        <div class="field"><label for="ex">Beispielsatz unter der Antwort</label><input type="checkbox" class="switch" id="ex" ${st.examples ? "checked" : ""}></div>
        <div class="field"><label for="rate">Sprechtempo</label><input type="range" id="rate" min="0.5" max="1.1" step="0.05" value="${st.rate}"></div>
        <div class="field"><span class="note" id="voice"></span><button class="link" id="test">Probe: 你好</button></div>
      </div>
    </div>
    <div class="set">
      <div><h2>Anki-Decks</h2><p>.apkg-Dateien aus Anki oder von ankiweb.net. Erneutes Importieren desselben Decks behält deinen Lernstand.</p></div>
      <div class="panel"><div class="field"><span class="note">Bilder und Ton aus dem Deck werden übernommen.</span><button class="btn small" id="import">Deck importieren</button></div></div>
    </div>
    <div class="set">
      <div><h2>Synchronisierung</h2><p>Gleicht deinen Lernstand zwischen iPhone und Mac ab, über ein geheimes Gist in deinem GitHub-Konto. Decks importierst du auf jedem Gerät einmal selbst.</p></div>
      <div class="panel" id="syncPanel"></div>
    </div>
    <div class="set">
      <div><h2>Erinnerung</h2><p>Eine Mitteilung am Abend, aber nur an Tagen, an denen du noch nicht gelernt hast.</p></div>
      <div class="panel" id="remindPanel"></div>
    </div>
    <div class="set">
      <div><h2>Sicherung</h2><p>Lernstand und Karten als Datei. Bilder und Ton sind nicht enthalten, dafür das Deck neu importieren.</p></div>
      <div class="panel">
        <div class="field"><span class="note" id="persist"></span><button class="btn small" id="export">Sichern</button></div>
        <div class="field"><span class="note">Ersetzt den aktuellen Stand.</span><button class="btn small secondary" id="restore">Sicherung laden</button></div>
      </div>
    </div>`;
  const v = $("#voice");
  v.textContent = voice ? `Stimme: ${voice.name}` : "Keine chinesische Stimme gefunden. iPhone: Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen → Chinesisch.";
  $("#auto").onchange = e => saveSettings({ ...settings(), autoSpeak: e.target.checked });
  $("#rate").onchange = e => saveSettings({ ...settings(), rate: +e.target.value });
  $("#ex").onchange = e => saveSettings({ ...settings(), examples: e.target.checked });
  $("#test").onclick = () => speak("你好");
  $("#import").onclick = pickImport;
  $("#export").onclick = exportBackup;
  $("#restore").onclick = () => pickFile(".json,application/json", restoreBackup);
  renderSync();
  renderReminder();
  navigator.storage?.persisted?.().then(p => $("#persist").textContent = p ? "Speicher ist dauerhaft geschützt." : "Tipp: Über „Zum Home-Bildschirm“ installiert, löscht iOS die Daten nicht.");
}

function renderSync() {
  const el = $("#syncPanel");
  if (!el) return;
  const c = Sync.cfg();
  if (c?.gistId) {
    const when = c.last ? new Date(c.last).toLocaleString("de", { weekday: "short", hour: "2-digit", minute: "2-digit" }) : "noch nie";
    el.innerHTML = `
      <div class="field"><span>Verbunden mit <b>${esc(c.user || "GitHub")}</b></span><button class="btn small" id="syncNow">Jetzt abgleichen</button></div>
      <p class="note ${c.error ? "err" : ""}">${c.error ? "Letzter Versuch fehlgeschlagen: " + esc(c.error) : "Zuletzt abgeglichen: " + when}</p>
      <div class="field"><span class="note">Abgleich läuft beim Öffnen, nach dem Lernen und beim Verlassen der App.</span><button class="link danger" id="syncOff">Trennen</button></div>`;
    $("#syncNow").onclick = async () => {
      $("#syncNow").disabled = true;
      try { await Sync.run(); toast("Abgeglichen"); } catch (e) { toast(e.message); }
      renderSync();
    };
    $("#syncOff").onclick = async () => {
      if (!confirm("Abgleich auf diesem Gerät beenden? Dein Lernstand hier und im Gist bleibt erhalten.")) return;
      await Sync.disconnect(); renderSync();
    };
  } else {
    el.innerHTML = `
      <p class="note">1. <a class="link" href="https://github.com/settings/tokens/new?scopes=gist&description=Z%C3%AC%20Lernstand" target="_blank" rel="noopener">Schlüssel bei GitHub erstellen</a>: nur „gist“ ankreuzen, Ablaufdatum wählen, unten auf „Generate token“, Schlüssel kopieren.</p>
      <p class="note">2. Hier einfügen. Auf dem zweiten Gerät denselben Schlüssel eintragen.</p>
      <div class="field"><input class="input" id="token" type="password" placeholder="ghp_…" autocomplete="off" spellcheck="false" aria-label="GitHub-Schlüssel"><button class="btn small" id="syncOn">Verbinden</button></div>`;
    $("#syncOn").onclick = async () => {
      const t = $("#token").value;
      if (!t.trim()) return;
      $("#syncOn").disabled = true;
      try { const u = await Sync.connect(t); toast("Verbunden mit " + u); }
      catch (e) { await Sync.disconnect(); toast(e.message); }
      renderSync();
    };
  }
}

// ---------- Erinnerung ----------
const VAPID_PUBLIC = "BCXxTXIHvO4EQixPrneyC9MgUngph5MgEsvUEymZpengnD8vATcy6bGw8q_kQFxc3Dd2462Uzq3a0Pmkm5pmiqc";
const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
function renderReminder() {
  const el = $("#remindPanel");
  if (!el) return;
  const r = M.kv.push || { on: false, hour: 19 };
  const standaloneHint = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone
    ? "Auf dem iPhone geht das nur, wenn du Zì vom Home-Bildschirm aus öffnest." : "Dieser Browser kann keine Mitteilungen empfangen.";
  if (!pushSupported()) { el.innerHTML = `<p class="note">${standaloneHint}</p>`; return; }
  if (!Sync.enabled()) { el.innerHTML = `<p class="note">Verbinde zuerst die Synchronisierung. Der Erinnerungsdienst sieht dort nach, ob du heute schon gelernt hast.</p>`; return; }
  const hours = Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${h === r.hour ? "selected" : ""}>${String(h).padStart(2, "0")}:00</option>`).join("");
  el.innerHTML = `
    <div class="field"><label for="remOn">Erinnern, wenn ich noch nicht gelernt habe</label><input type="checkbox" class="switch" id="remOn" ${r.on ? "checked" : ""}></div>
    <div class="field"><label for="remHour">Uhrzeit</label><select id="remHour" class="select">${hours}</select></div>
    <p class="note">Kommt gegen diese Uhrzeit, manchmal ein paar Minuten später. Gilt nur für dieses Gerät.</p>
    ${r.on ? `<div class="field"><span class="note">Mitteilungen erlaubt: ${Notification.permission === "granted" ? "ja" : "nein"}</span><button class="link" id="remTest">Probe-Mitteilung</button></div>` : ""}`;
  $("#remOn").onchange = e => setReminder({ on: e.target.checked }).catch(err => { toast(err.message); renderReminder(); });
  $("#remHour").onchange = e => setReminder({ hour: +e.target.value }).catch(err => toast(err.message));
  $("#remTest")?.addEventListener("click", async () => {
    const reg = await navigator.serviceWorker.ready;
    reg.showNotification("Heute noch nicht gelernt", { body: "So sieht die Erinnerung aus.", icon: "icons/icon-192.png", tag: "zi-erinnerung" });
  });
}
async function setReminder(patch) {
  const r = { on: false, hour: 19, ...(M.kv.push || {}), ...patch };
  if (patch.on) {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") throw new Error("Mitteilungen wurden nicht erlaubt. In den iPhone-Einstellungen unter Mitteilungen → Zì änderbar.");
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: VAPID_PUBLIC });
    r.sub = sub.toJSON();
  }
  r.tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin";
  r.mod = Date.now();
  const w = [["kv", "push", r]];
  if (!M.kv.deviceId) w.push(["kv", "deviceId", "d" + Math.random().toString(36).slice(2, 10)]);
  await Store.write(w);
  await Sync.run().catch(() => {});
  if (patch.on !== undefined) toast(r.on ? `Erinnerung um ${r.hour}:00 ist an` : "Erinnerung ist aus");
  renderReminder();
}

function exportBackup() {
  const data = { app: "zi", version: 1, kv: M.kv };
  for (const s of ["decks", "notetypes", "notes", "cards"]) data[s] = Object.fromEntries(M[s]);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
  a.download = `zi-sicherung-${SRS.dayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast("Sicherung heruntergeladen");
}
async function restoreBackup(file) {
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== "zi" || !data.cards) throw new Error();
    if (!confirm(`Sicherung mit ${Object.keys(data.cards).length} Karten laden? Der aktuelle Stand wird ersetzt.`)) return;
    const w = [];
    for (const s of ["decks", "notetypes", "notes", "cards"]) {
      for (const k of M[s].keys()) if (!(k in data[s])) w.push([s, k, null]);
      for (const [k, v] of Object.entries(data[s])) w.push([s, k, v]);
    }
    for (const [k, v] of Object.entries(data.kv || {})) w.push(["kv", k, v]);
    await Store.write(w);
    toast("Sicherung geladen");
    location.hash = "#/";
  } catch { alert("Diese Datei ist keine gültige Sicherung von Zì."); }
}

// ---------- Import ----------
function pickFile(accept, cb) {
  const f = $("#file");
  if (accept) f.setAttribute("accept", accept); else f.removeAttribute("accept");
  f.value = "";
  f.onchange = () => f.files[0] && cb(f.files[0]);
  f.click();
}
function pickImport() { pickFile(null, runImport); } // ohne Filter: iOS graut .apkg sonst aus
async function runImport(file) {
  const sheet = document.createElement("div");
  sheet.className = "sheet";
  sheet.innerHTML = `<div class="box"><h2>Deck wird importiert</h2><p id="step">${esc(file.name)}</p><div id="act"></div></div>`;
  document.body.append(sheet);
  const step = t => sheet.querySelector("#step").textContent = t;
  try {
    if (!/\.(apkg|colpkg)$/i.test(file.name)) throw new Error("Bitte eine .apkg-Datei aus Anki wählen.");
    const r = await Apkg.importFile(file, step);
    await Sync.applyExtra(); // Lernstand von anderen Geräten auf die neuen Karten übertragen
    await Sync.deckImported(r.decks); // Deck auch auf die anderen Geräte bringen
    sheet.querySelector("h2").textContent = "Import fertig";
    step(r.decks.map(d => `„${d.name}“: ${d.count} Karten`).join(", ") + (r.media ? `, ${r.media} Medien-Dateien.` : "."));
    sheet.querySelector("#act").innerHTML = `<a class="btn" style="width:100%" href="#/deck/${encodeURIComponent(r.decks[0]?.id || "")}">Stapel öffnen</a>`;
  } catch (e) {
    console.error(e);
    sheet.querySelector("h2").textContent = "Import fehlgeschlagen";
    step(e.message || String(e));
    sheet.querySelector("#act").innerHTML = `<button class="btn secondary" style="width:100%">Schließen</button>`;
  }
  sheet.onclick = e => { if (e.target === sheet || e.target.closest("button,a")) { sheet.remove(); route(); } };
}

// ---------- Kleinkram ----------
function toast(text) {
  if (!text) return;
  $(".toast")?.remove();
  const t = document.createElement("div"); t.className = "toast"; t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}

// ---------- Start ----------
(async () => {
  await Store.open();
  await Store.loadAll();
  await seed();
  navigator.storage?.persist?.();
  document.addEventListener("zi-synced", e => {
    if (e.detail.installed?.length) toast(`Vom anderen Gerät übernommen: ${e.detail.installed.join(", ")}`);
    const page = (location.hash.split("/")[1] || "");
    if (e.detail.ok && !S && (page === "" || page === "deck" || page === "stats")) route();
    if (page === "settings") { renderSync(); renderReminder(); }
    // Die offene Karte wurde inzwischen auf einem anderen Gerät bewertet: weiter mit der nächsten
    if (S?.cur && M.cards.get(S.cur.id) !== S.cur.c) nextCard();
  });
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js");
  // Erst den gemeinsamen Stand holen, dann die App zeigen (höchstens 10 s warten)
  if (Sync.enabled()) {
    view.innerHTML = `<p class="note">Lernstand wird geholt …</p>`;
    const ok = await Promise.race([Sync.run().catch(() => false), new Promise(r => setTimeout(r, 10000))]);
    if (!ok) toast("Abgleich hat nicht geklappt. Du siehst den letzten Stand dieses Geräts.");
  }
  route();
})();
