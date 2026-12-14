// Tippen: Pinyin mit Ton eintippen. Eigene Übung neben dem Lernen.
// Liest Karten und Notizen nur. Schreibt nichts in den Speicher, ändert keinen Lernstand und kein Protokoll.
const Tippen = (() => {
  const MARKS = { a: "āáǎà", e: "ēéěè", i: "īíǐì", o: "ōóǒò", u: "ūúǔù", "ü": "ǖǘǚǜ" };
  const PY_OK = /^[a-zA-Züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ\s'’·0-5,/-]+$/;

  // "ni3 hao3" → "nǐ hǎo"; Ton 5, 0 oder keine Zahl: neutraler Ton
  function toMarks(s) {
    s = s.normalize("NFC").replace(/u:|v/gi, "ü");
    return s.replace(/([a-zü]+)([0-5])/gi, (_, syl, t) => {
      if (t === "0" || t === "5") return syl;
      const low = syl.toLowerCase();
      let i = low.search(/[ae]/);
      if (i < 0) i = low.indexOf("ou");
      if (i < 0) for (let k = low.length - 1; k >= 0; k--) if (MARKS[low[k]]) { i = k; break; }
      if (i < 0) return syl;
      return syl.slice(0, i) + MARKS[low[i]][t - 1] + syl.slice(i + 1);
    });
  }
  const norm = s => toMarks(s).toLowerCase().replace(/[\s'’·-]/g, "");
  const noTones = s => norm(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC");

  // Zeichen, Pinyin und Bedeutung aus einer Notiz holen. null, wenn eins davon fehlt.
  function word(noteId) {
    const n = M.notes.get(noteId), nt = n && M.notetypes.get(n.nt);
    if (!nt) return null;
    const f = n.fields.map(x => Render.stripHtml(x.replace(/<(br|\/p|\/div|\/li)\b[^>]*>/gi, " $&")).replace(/\s+/g, " ").trim());
    const hzIdx = f.findIndex(x => Render.CJK.test(x));
    if (hzIdx < 0) return null;
    const hz = Render.fixRadicals(Render.firstChinese(f[hzIdx]));
    let pyIdx = nt.fields.findIndex(name => /pinyin|拼音/i.test(name));
    let py = pyIdx >= 0 ? f[pyIdx] : "";
    if (!py) { // z. B. "你好 你好 nǐhǎo": Pinyin steht hinter den Zeichen
      py = f[hzIdx].replace(/[⺀-⿟㐀-䶿一-鿿豈-﫿々〇]+/g, " ").trim();
      pyIdx = hzIdx;
    }
    if (!py || !PY_OK.test(py) || !/[a-zü]/i.test(py)) return null;
    const de = f.find((x, i) => i !== hzIdx && i !== pyIdx && x && !Render.CJK.test(x)) || "";
    return { hz, py, de, answers: py.split(/[,/]/).map(norm).filter(Boolean) };
  }

  function pool(deckId, learnedOnly) {
    const out = [], seen = new Set();
    for (const c of M.cards.values()) {
      if (c.ord !== 0 || seen.has(c.note) || (deckId && c.deck !== deckId) || (learnedOnly && c.isNew)) continue;
      seen.add(c.note);
      const w = word(c.note);
      if (w) out.push(w);
    }
    return out;
  }

  // ---------- Ansicht ----------
  let R = null; // Runde
  const opts = { deck: "", learned: true, size: 20 };

  function view() {
    R = null;
    const decks = allDecks();
    const n = pool(opts.deck, opts.learned).length;
    $("#view").innerHTML = `
      <div class="head"><div>
        <h1>Tippen</h1>
        <p class="lede">Du siehst das Zeichen und tippst das Pinyin mit Ton. Zählt nicht für deinen Lernplan.</p>
      </div></div>
      <div class="set">
        <div><h2>Runde</h2><p>Falsche Wörter kommen am Ende der Runde noch einmal.</p></div>
        <div class="panel">
          <div class="field"><label for="tDeck">Stapel</label><select id="tDeck" class="select">
            <option value="">Alle Stapel</option>
            ${decks.map(([id, d]) => `<option value="${esc(id)}" ${id === opts.deck ? "selected" : ""}>${esc(d.name)}</option>`).join("")}
          </select></div>
          <div class="field"><label for="tLearned">Nur Wörter, die ich schon gelernt habe</label><input type="checkbox" class="switch" id="tLearned" ${opts.learned ? "checked" : ""}></div>
          <div class="field"><span class="note num">${n} ${n === 1 ? "Wort" : "Wörter"} verfügbar, ${Math.min(n, opts.size)} pro Runde</span>
            <button class="btn small" id="tGo" ${n ? "" : "disabled"}>Runde starten</button></div>
          ${!n && opts.learned ? `<p class="note">Noch keine gelernten Wörter hier. Schalte den Schalter aus, um alle zu üben.</p>` : ""}
        </div>
      </div>`;
    $("#tDeck").onchange = e => { opts.deck = e.target.value; view(); };
    $("#tLearned").onchange = e => { opts.learned = e.target.checked; view(); };
    $("#tGo").onclick = start;
  }

  function start() {
    const all = pool(opts.deck, opts.learned);
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    const words = all.slice(0, opts.size);
    R = { queue: [...words], total: words.length, firstTry: 0, missed: new Set(), cur: null };
    next();
  }

  function next() {
    if (!R) return;
    R.cur = R.queue.shift();
    if (!R.cur) return done();
    const w = R.cur, left = R.queue.length + 1;
    $("#view").innerHTML = `
      <div class="head"><div>
        <p class="lede" style="margin:0 0 8px"><button class="link" id="tEnd">← Runde beenden</button></p>
        <p class="lede num" style="margin:0">Noch ${left} · ${R.firstTry} auf Anhieb richtig</p>
      </div></div>
      <div class="panel tip">
        <button class="tip-hz" id="tSay" aria-label="Vorlesen">${esc(w.hz)}</button>
        <p class="tip-de">${esc(w.de)}</p>
        <form id="tForm" class="tip-form" autocomplete="off">
          <input class="search" id="tIn" type="text" placeholder="z. B. ni3 hao3" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Pinyin mit Ton">
          <p class="tip-live" id="tLive">&nbsp;</p>
          <div class="tip-act"><button type="button" class="btn secondary" id="tSkip">Weiß ich nicht</button><button class="btn" id="tCheck">Prüfen</button></div>
        </form>
        <div id="tRes"></div>
      </div>`;
    $("#tEnd").onclick = view;
    $("#tSay").onclick = () => speak(w.hz);
    const input = $("#tIn");
    input.oninput = () => $("#tLive").textContent = toMarks(input.value) || " ";
    $("#tForm").onsubmit = e => { e.preventDefault(); if (input.value.trim()) check(input.value); };
    $("#tSkip").onclick = () => check("");
    input.focus();
  }

  function check(typed) {
    const w = R.cur, ok = typed && w.answers.includes(norm(typed));
    const toneOnly = !ok && typed && w.answers.some(a => noTones(a) === noTones(typed));
    if (ok && !R.missed.has(w)) R.firstTry++;
    if (!ok) { R.missed.add(w); R.queue.push(w); }
    speak(w.hz);
    $("#tForm").remove();
    $("#tRes").innerHTML = `
      <p class="tip-verdict ${ok ? "ok" : "bad"}">${ok ? "Richtig" : toneOnly ? "Laute richtig, Ton falsch" : typed ? "Leider falsch" : "Lösung"}</p>
      <p class="tip-py">${esc(w.py)}</p>
      ${typed && !ok ? `<p class="note">Du: ${esc(toMarks(typed))}</p>` : ""}
      <button class="btn" id="tNext" style="width:100%;margin-top:16px">Weiter</button>`;
    $("#tNext").onclick = next;
    $("#tNext").focus();
  }

  function done() {
    const missed = [...R.missed];
    $("#view").innerHTML = `
      <div class="head"><div>
        <h1>Runde fertig</h1>
        <p class="lede num">${R.firstTry} von ${R.total} auf Anhieb richtig.</p>
      </div></div>
      ${missed.length ? `<section class="panel"><div class="panel-head"><h2>Daneben <span class="chip num">${missed.length}</span></h2></div>
        <div class="list">${missed.map(w => `<div class="item"><span class="hzc" data-say="${esc(w.hz)}">${esc(w.hz)}</span><span class="tx">${esc(w.py)}<br><span class="muted">${esc(w.de)}</span></span></div>`).join("")}</div></section>` : ""}
      <div class="tip-act" style="margin-top:24px"><button class="btn secondary" id="tBack">Zurück</button><button class="btn" id="tAgain">Neue Runde</button></div>`;
    $("#view .list")?.addEventListener("click", e => { const s = e.target.closest("[data-say]"); if (s) speak(s.dataset.say); });
    $("#tBack").onclick = view;
    $("#tAgain").onclick = start;
  }

  return { view, toMarks, norm, word };
})();
