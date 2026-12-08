// Kartenvorlagen wie in Anki: {{Feld}}, {{FrontSide}}, {{#Feld}}…{{/Feld}}, {{^Feld}}…{{/Feld}},
// Filter text:, cloze:, hint:, furigana:, tts …:, type: (wird ausgeblendet).
const Render = (() => {
  const CJK = /[㐀-䶿一-鿿豈-﫿⺀-⿟々〇]/;
  const CJK_RUN = /[㐀-䶿一-鿿豈-﫿⺀-⿟々〇]+/g;

  // Radikal-Symbole aus PDF-Kopien → normale Zeichen (Kangxi über NFKC, der Rest per Tabelle)
  const RADICALS = { "⻄": "西", "⻅": "见", "⻋": "车", "⻔": "门", "⻚": "页", "⻛": "风", "⻜": "飞", "⻢": "马",
    "⻓": "长", "⻆": "角", "⻝": "食", "⻥": "鱼", "⻦": "鸟", "⻨": "麦", "⻩": "黄", "⻬": "齐", "⻮": "齿",
    "⻰": "龙", "⻳": "龟", "⻉": "贝", "⻊": "足", "⻑": "長", "⻘": "青", "⻙": "韦", "⻏": "阝", "⻖": "阝" };
  const fixRadicals = s => s.replace(/[⺀-⿟]/g, ch => RADICALS[ch] || ch.normalize("NFKC"));

  const stripHtml = s => { const d = document.createElement("div"); d.innerHTML = s; return d.textContent; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  function cloze(text, n, side) {
    return text.replace(/\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g, (_, num, body, hint) => {
      if (+num !== n) return body;
      return side === "q"
        ? `<span class="cloze">[${hint ? esc(hint) : "…"}]</span>`
        : `<span class="cloze">${body}</span>`;
    });
  }
  function furigana(s, mode) {
    return s.replace(/ ?([^ >]+?)\[(.+?)\]/g, (_, base, reading) =>
      mode === "kana" ? reading : mode === "kanji" ? base : `<ruby>${base}<rt>${reading}</rt></ruby>`);
  }

  function applyFilters(value, filters, ctx) {
    for (const f of filters.reverse()) {
      const name = f.trim();
      if (name === "text") value = esc(stripHtml(value));
      else if (name === "cloze") value = cloze(value, ctx.ord + 1, ctx.side);
      else if (name === "type") value = "";
      else if (name === "hint") value = value ? `<details class="hint"><summary>Hinweis</summary>${value}</details>` : "";
      else if (name === "furigana" || name === "kana" || name === "kanji") value = furigana(value, name);
      else if (name.startsWith("tts")) {
        const say = stripHtml(value).trim();
        value = say ? `<button class="say" data-say="${esc(say)}" aria-label="Vorlesen">${Render.SPEAKER}</button>` : "";
      }
    }
    return value;
  }

  function fill(tpl, fields, ctx) {
    // Abschnitte, von innen nach außen
    let prev;
    do {
      prev = tpl;
      tpl = tpl.replace(/\{\{([#^])\s*([^}]+?)\s*\}\}((?:(?!\{\{[#^])[\s\S])*?)\{\{\/\s*\2\s*\}\}/g, (_, kind, key, inner) => {
        const name = key.split(":").pop().trim();
        const has = stripHtml(fields[name] || "").trim() !== "";
        return (kind === "#" ? has : !has) ? inner : "";
      });
    } while (tpl !== prev);
    return tpl.replace(/\{\{([^}]+?)\}\}/g, (_, key) => {
      key = key.trim();
      if (key === "FrontSide") return ctx.front || "";
      const parts = key.split(":");
      const name = parts.pop().trim();
      let value = name in fields ? fields[name] : name === "Deck" ? ctx.deck : name === "Card" ? ctx.card : "";
      return applyFilters(value || "", parts, ctx);
    });
  }

  // Ein Karten-Paar (Frage, Antwort) als HTML
  function card(nt, tmpl, note, ctx) {
    const fields = {};
    nt.fields.forEach((f, i) => fields[f] = note.fields[i] || "");
    const base = { ord: ctx.ord, deck: ctx.deck, card: tmpl.name };
    const q = fill(tmpl.q, fields, { ...base, side: "q" });
    const a = fill(tmpl.a, fields, { ...base, side: "a", front: fill(tmpl.q.replace(/\{\{type:[^}]+\}\}/g, ""), fields, { ...base, side: "q" }) });
    return { q, a };
  }

  // HTML aufbereiten: gefährliches entfernen, Ton-Platzhalter ersetzen, im sauberen Modus Fremdformatierung weg
  function prepare(html, { clean }) {
    const t = document.createElement("template");
    t.innerHTML = html.replace(/\[sound:([^\]]+)\]/g, (_, f) =>
      `<button class="say" data-audio="${esc(f)}" aria-label="Abspielen">${Render.SPEAKER}</button>`);
    const root = t.content;
    root.querySelectorAll("script,iframe,object,embed,link,meta,base,form").forEach(n => n.remove());
    root.querySelectorAll("*").forEach(el => {
      for (const a of [...el.attributes]) {
        if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) el.removeAttribute(a.name);
        else if (clean && (a.name === "style" || (el.tagName === "FONT" && /^(face|size|color)$/.test(a.name)))) el.removeAttribute(a.name);
      }
    });
    if (clean) {
      root.querySelectorAll("style").forEach(n => n.remove());
      markChinese(root);
    }
    return root;
  }

  // Zeichen in <span class="hz"> fassen; Text direkt hinter den Zeichen (meist Pinyin) in eine eigene Zeile darunter
  function markChinese(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (CJK.test(walker.currentNode.nodeValue)) nodes.push(walker.currentNode);
    for (const node of nodes) {
      if (node.parentElement && node.parentElement.closest(".hz,ruby,button")) continue;
      const text = node.nodeValue;
      const frag = document.createDocumentFragment();
      let last = 0, m;
      CJK_RUN.lastIndex = 0;
      while ((m = CJK_RUN.exec(text))) {
        if (m.index > last) frag.append(text.slice(last, m.index));
        const s = document.createElement("span"); s.className = "hz"; s.textContent = m[0]; frag.append(s);
        last = m.index + m[0].length;
      }
      const rest = text.slice(last);
      if (/\p{L}/u.test(rest)) {
        const p = document.createElement("span"); p.className = "py"; p.textContent = rest.trim(); frag.append(p);
      } else if (rest) frag.append(rest);
      node.replaceWith(frag);
    }
    // Text, der in einem eigenen Stück hinter den letzten Zeichen eines Absatzes steht, ist meist Pinyin
    const blocks = new Set([...root.querySelectorAll(".hz")].map(h => h.parentElement?.closest("p,div,li,td") || root));
    for (const block of blocks) {
      const hz = block.querySelectorAll(".hz"), lastHz = hz[hz.length - 1];
      const w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT), after = [];
      // Nur bis zur nächsten Trennlinie (Antwort) oder zum nächsten Absatz
      const stop = [...block.querySelectorAll("hr,p,div,br + br")].find(e => lastHz.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING && !e.contains(lastHz));
      while (w.nextNode()) {
        const t = w.currentNode;
        if (stop && stop.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING) break;
        if (lastHz.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING && !lastHz.contains(t)
          && !t.parentElement.closest(".py,button") && /\p{L}/u.test(t.nodeValue)) after.push(t);
      }
      after.forEach((t, i) => {
        const p = document.createElement("span"); p.className = i ? "py more" : "py"; p.textContent = t.nodeValue.trim();
        t.replaceWith(p);
      });
    }
  }

  function firstChinese(html) {
    const m = stripHtml(html).match(CJK_RUN);
    return m ? m[0] : "";
  }
  function chineseCount(html) {
    return (stripHtml(html).match(CJK_RUN) || []).join("").length;
  }

  const SPEAKER = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>`;

  return { card, prepare, fixRadicals, stripHtml, esc, firstChinese, chineseCount, CJK, SPEAKER };
})();
