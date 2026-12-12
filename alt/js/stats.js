// Statistik: alles wird aus dem Bewertungsprotokoll (M.revlog) und den Kartenzuständen berechnet.
// Protokoll-Eintrag: [Zeit, Karten-ID, Note (0 = vorgestellt, 1 = Nochmal … 4 = Leicht), Abstand in Tagen, Stapel, neu?]

function statsData() {
  const log = [...M.revlog.values()].sort((a, b) => a[0] - b[0]);
  const logged = new Set(log.map(e => e[1]));

  // Karten, die schon vor dem Protokoll gelernt wurden, zählen von Anfang an mit
  let baseLearned = 0, baseSure = 0;
  for (const [id, c] of M.cards) if (!logged.has(id) && c.ivl > 0) { baseLearned++; if (c.ivl >= 21) baseSure++; }
  let learned = 0, sure = 0;
  for (const c of M.cards.values()) if (c.ivl > 0) { learned++; if (c.ivl >= 21) sure++; }

  // Verlauf: pro Tag, wie viele Karten gelernt (Abstand ≥ 1 Tag) und sicher (≥ 21 Tage) waren
  const today = SRS.dayStart();
  const first = log.length ? SRS.dayStart(log[0][0]) : today;
  const start = Math.max(first, today - 89 * SRS.DAY);
  const ivl = new Map(), curve = [];
  let i = 0, l = baseLearned, s = baseSure;
  for (let d = first; d <= today; d += SRS.DAY) {
    for (; i < log.length && log[i][0] < d + SRS.DAY; i++) {
      const [, id, , iv] = log[i], before = ivl.get(id) || 0;
      if (before > 0) l--; if (before >= 21) s--;
      if (iv > 0) l++; if (iv >= 21) s++;
      ivl.set(id, iv);
    }
    if (d >= start) curve.push({ day: d, learned: l, sure: s });
  }

  // Trefferquote: Antworten ohne „Nochmal“ in den letzten 30 Tagen
  const since = today - 29 * SRS.DAY;
  const answers = log.filter(e => e[0] >= since && e[2] >= 1);
  const right = answers.filter(e => e[2] >= 2).length;

  // Schwerste Wörter: am häufigsten „Nochmal“
  const again = new Map();
  for (const e of log) if (e[2] === 1) again.set(e[1], (again.get(e[1]) || 0) + 1);
  const hardest = [...again].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, n]) => {
    const note = M.notes.get(M.cards.get(id)?.note);
    const fields = (note?.fields || []).map(f => Render.stripHtml(f).replace(/\s+/g, " ").trim()).filter(Boolean);
    const hz = Render.firstChinese(fields.join(" "));
    // Bedeutung steht in Anki-Decks fast immer im letzten Feld
    return { n, word: hz || fields[0] || "–", meaning: fields.length > 1 ? fields[fields.length - 1] : "" };
  });

  return { learned, sure, curve, answers: answers.length, right, hardest, days: reviewDays() };
}

function statsView() {
  const d = statsData();
  const rate = d.answers ? Math.round(d.right / d.answers * 100) : null;
  const studyDays = [...d.days.values()].filter(Boolean).length;
  const line = d.learned
    ? `Du hast ${d.learned} ${d.learned === 1 ? "Karte" : "Karten"} gelernt, ${d.sure} davon sitzen sicher.`
    : "Noch keine Karte gelernt. Sobald du lernst, füllt sich diese Seite.";
  view.innerHTML = `
    <div class="head"><div><h1>Statistik</h1><p class="lede num">${line}</p></div></div>
    <div class="grid">
      <div class="tile s3"><span class="label">Gelernt</span><span class="value num">${d.learned}</span><span class="cap">Karten aus der Lernphase</span></div>
      <div class="tile s3"><span class="label">Sicher</span><span class="value num">${d.sure}</span><span class="cap">Abstand 21 Tage oder mehr</span></div>
      <div class="tile s3"><span class="label">Trefferquote</span><span class="value num">${rate === null ? "–" : rate + " %"}</span><span class="cap num">${d.answers ? `${d.right} von ${d.answers} ohne „Nochmal“, 30 Tage` : "noch keine Antworten"}</span></div>
      <div class="tile s3"><span class="label">Lerntage</span><span class="value num">${studyDays}</span><span class="cap">${streak()} ${streak() === 1 ? "Tag" : "Tage"} in Folge</span></div>

      <section class="panel s8 fill">
        <div class="panel-head"><h2>Verlauf</h2>
          <div class="legend"><span class="l">gelernt</span><span class="m">sicher</span></div></div>
        <div id="curve" class="curve"></div>
      </section>
      <section class="panel s4 fill">
        <div class="panel-head"><h2>Schwerste Wörter</h2></div>
        ${d.hardest.length ? `<div class="hard">${d.hardest.map(h => `
          <div class="hard-row"><span class="hzc">${esc(h.word)}</span><span class="tx">${esc(h.meaning)}</span><span class="num muted">${h.n}× Nochmal</span></div>`).join("")}</div>`
          : `<div class="empty">Noch kein Wort mit „Nochmal“ bewertet.</div>`}
      </section>
      <section class="panel s12">
        <div class="panel-head"><h2>Lernkalender</h2><span class="note num">${studyDays} ${studyDays === 1 ? "Tag" : "Tage"} gelernt</span></div>
        ${calendar(d.days)}
      </section>
    </div>`;
  drawCurve($("#curve"), d.curve);
}

function drawCurve(el, pts) {
  if (pts.length < 2) {
    el.innerHTML = `<div class="empty">Die Kurve entsteht ab dem zweiten Lerntag. Heute: ${pts[0]?.learned ?? 0} gelernt, ${pts[0]?.sure ?? 0} sicher.</div>`;
    return;
  }
  const W = el.clientWidth || 600, H = 200, padL = 36, padB = 24, padT = 8;
  const max = Math.max(4, ...pts.map(p => p.learned));
  const raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 5, 10].map(f => f * mag).find(v => v >= raw); // runde Schritte, etwa 4 Linien
  const top = Math.ceil(max / step) * step;
  const x = i => padL + i * (W - padL - 8) / (pts.length - 1);
  const y = v => padT + (H - padT - padB) * (1 - v / top);
  const path = k => pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}`).join("");
  const ticks = []; for (let v = 0; v <= top; v += step) ticks.push(v);
  const fmtDay = t => new Date(t).toLocaleDateString("de", { day: "numeric", month: "short" });
  const labels = [0, Math.floor((pts.length - 1) / 2), pts.length - 1];
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Verlauf gelernter und sicherer Karten">
    ${ticks.map(v => `<line x1="${padL}" x2="${W - 8}" y1="${y(v)}" y2="${y(v)}" class="grid-l"/><text x="${padL - 8}" y="${y(v) + 4}" text-anchor="end" class="tick">${v}</text>`).join("")}
    <path d="${path("sure")}" class="ln-sure"/>
    <path d="${path("learned")}" class="ln-learned"/>
    ${labels.map(i => `<text x="${x(i)}" y="${H - 6}" text-anchor="${i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle"}" class="tick">${i === pts.length - 1 ? "Heute" : fmtDay(pts[i].day)}</text>`).join("")}
  </svg>`;
}

function calendar(days) {
  const weeks = innerWidth < 700 ? 15 : 26;
  const today = SRS.dayStart();
  const dow = (new Date(today).getDay() + 6) % 7; // Montag = 0
  const startDay = today - (dow + (weeks - 1) * 7) * SRS.DAY;
  const max = Math.max(1, ...days.values());
  const cells = [];
  for (let w = 0; w < weeks; w++) for (let r = 0; r < 7; r++) {
    const t = startDay + (w * 7 + r) * SRS.DAY;
    if (t > today) { cells.push(`<i class="c future"></i>`); continue; }
    const n = days.get(SRS.dayKey(t)) || 0;
    const lvl = n === 0 ? 0 : Math.min(4, Math.ceil(n / max * 4));
    cells.push(`<i class="c l${lvl}" title="${new Date(t).toLocaleDateString("de", { weekday: "short", day: "numeric", month: "short" })}: ${n} Bewertungen"></i>`);
  }
  return `<div class="cal" style="grid-template-columns: repeat(${weeks}, 1fr)">${cells.join("")}</div>
    <div class="cal-legend"><span>weniger</span><i class="c l0"></i><i class="c l1"></i><i class="c l2"></i><i class="c l3"></i><i class="c l4"></i><span>mehr</span></div>`;
}
