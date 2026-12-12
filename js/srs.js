// Wiederholungs-Algorithmus, vereinfachtes Anki (SM-2) mit Lernschritten 1 und 10 Minuten.
// Der Lerntag beginnt wie bei Anki um 4 Uhr morgens.
const SRS = (() => {
  const MIN = 60e3, DAY = 864e5, STEPS = [1, 10];

  function dayStart(now = Date.now()) {
    const d = new Date(now); d.setHours(4, 0, 0, 0);
    if (d.getTime() > now) d.setDate(d.getDate() - 1);
    return d.getTime();
  }
  const dayKey = (now = Date.now()) => new Date(dayStart(now)).toLocaleDateString("sv");

  const fresh = () => ({ isNew: true, step: 0, ivl: 0, ease: 2.5, due: 0, lapses: 0, reps: 0, relearn: false });
  const inLearning = c => !c.isNew && (c.ivl === 0 || c.relearn);
  const isDue = (c, now = Date.now()) => !c.isNew && (inLearning(c) ? c.due <= now : c.due < dayStart(now) + DAY);

  // Streuung wie bei Anki: Abstände ab 3 Tagen um ±5 % (mindestens ±1 Tag) zufällig verschieben,
  // damit am selben Tag gelernte Wörter nicht für immer gemeinsam wiederkommen.
  const spread = ivl => {
    if (ivl < 3) return ivl;
    const f = Math.max(1, Math.round(ivl * 0.05));
    return ivl + Math.floor(Math.random() * (2 * f + 1)) - f;
  };

  // fuzz = true nur beim echten Bewerten, nicht für die Vorschau auf den Knöpfen
  function schedule(c, grade, now = Date.now(), fuzz = false) {
    c = { ...c, reps: (c.reps || 0) + 1 };
    if (c.isNew || inLearning(c)) {
      if (grade === 1) { c.step = 0; c.due = now + STEPS[0] * MIN; c.missed = true; }
      else if (grade === 2) { c.due = now + (c.step === 0 ? 6 : STEPS[c.step]) * MIN; }
      else if (grade === 3 && c.step + 1 < STEPS.length) { c.step++; c.due = now + STEPS[c.step] * MIN; }
      else {
        // „Leicht“ nach einem „Nochmal“ in derselben Lernphase gibt 2 statt 4 Tage:
        // Was eben noch falsch war, steckt erst im Kurzzeitgedächtnis.
        c.ivl = c.relearn ? c.ivl : (grade === 4 ? (c.missed ? 2 : 4) : 1);
        c.step = -1; c.relearn = false; delete c.missed; c.due = dayStart(now) + c.ivl * DAY;
      }
      c.isNew = false;
      return c;
    }
    if (grade === 1) {
      c.lapses++; c.ease = Math.max(1.3, c.ease - 0.2);
      c.ivl = Math.max(1, Math.round(c.ivl * 0.5));
      c.relearn = true; c.step = 0; c.due = now + 10 * MIN;
      return c;
    }
    if (grade === 2) { c.ivl = Math.max(c.ivl + 1, c.ivl * 1.2); c.ease = Math.max(1.3, c.ease - 0.15); }
    if (grade === 3) c.ivl = Math.max(c.ivl + 1, c.ivl * c.ease);
    if (grade === 4) { c.ivl = Math.max(c.ivl + 1, c.ivl * c.ease * 1.3); c.ease += 0.15; }
    c.ivl = Math.round(c.ivl);
    if (fuzz) c.ivl = spread(c.ivl);
    c.due = dayStart(now) + c.ivl * DAY;
    return c;
  }

  // Neues Wort wurde vorgestellt: erste Abfrage nach 1 Minute, dann die normalen Lernschritte
  const introduce = (c, now = Date.now()) => ({ ...c, isNew: false, step: 0, ivl: 0, due: now + STEPS[0] * MIN, reps: (c.reps || 0) + 1 });

  function fmt(ms) {
    const m = Math.max(1, Math.round(ms / MIN));
    if (m < 60) return m + " Min";
    if (m < 1440) return Math.round(m / 60) + " Std";
    const d = Math.round(m / 1440);
    if (d < 31) return d + (d === 1 ? " Tag" : " Tage");
    if (d < 365) return (d / 30).toFixed(1).replace(".0", "").replace(".", ",") + " Mon.";
    return (d / 365).toFixed(1).replace(".", ",") + " J.";
  }

  return { MIN, DAY, dayStart, dayKey, fresh, inLearning, isDue, schedule, introduce, fmt };
})();
