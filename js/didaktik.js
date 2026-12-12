// Didaktik für HSK 1 (neu): Reihenfolge nach Nutzen, Verwechslungsgruppen, Beispielsätze.
// Gilt nur für das eingebaute HSK-Deck (Notizen „hsk1:<Nummer>“).
const Didaktik = (() => {
  // Stufe 1: was man auf einer Reise in China sofort braucht (Zahlen, Geld, Essen, Wege, Fragen, Höflichkeit).
  // Stufe 3: Schule, Unterricht und Familienfeinheiten. Alles andere ist Stufe 2.
  const TIER1 = `一 二 三 四 五 六 七 八 九 十 零 百 千 两 半 一半 块 元 钱 多少 贵 便宜 有点儿 一点儿 太
    你好 谢谢 不客气 对不起 没关系 没事 再见 请 请问 喂 没问题 问题 早上 好 是 不 不要 吗 呢 吧
    我 你 他 她 我们 你们 他们 您 这 那 这个 那个 这儿 那儿 这里 那里 这边 那边 哪 哪个 哪儿 哪里 几
    什么 谁 怎么 怎么样 有 没有 要 想 去 来 到 回 吃 喝 买 卖 叫 会 能 可以 说 看 听 知道 坐 住 找 在
    饭 菜 茶 水 米饭 面条儿 包子 饺子 面包 牛奶 鸡蛋 苹果 水果 好吃 饭店 超市 商店 店
    出租车 火车 飞机 医院 房间 手机 点 分 现在 今天 明天 昨天 天 小时 分钟 大 小 多 少 热 冷 中国 中文 汉语`;
  const TIER3 = `小学 小学生 中学 中学生 上学 上课 下课 课 小朋友 第 女士 同学 学生 学校 大学 大学生 读书 读 汉字 字 写
    妹妹 弟弟 姐姐 哥哥 儿子 女儿 男朋友 女朋友 老师 电脑 电视 歌 唱 好听 猫 狗 它 它们 她们 有的 有些 那些 哪些
    上班 下班 工作 公司 本 件 口 星期日 白天 今年 明年 去年`;
  const tierOf = new Map();
  TIER1.split(/\s+/).filter(Boolean).forEach(w => tierOf.set(w, 1));
  TIER3.split(/\s+/).filter(Boolean).forEach(w => { if (!tierOf.has(w)) tierOf.set(w, 3); });

  // Leicht zu verwechseln: gleiche Form, ähnlicher Klang, Gegenteile, ähnliche Bedeutung
  const GROUPS = [
    "买 卖", "四 十", "是 十", "那 哪", "那儿 哪儿", "那里 哪里", "那个 哪个", "那些 哪些", "有点儿 一点儿", "一些 有些",
    "二 两", "小 少", "会 能 可以", "看见 听见", "书店 商店", "上午 下午 中午", "早饭 午饭 晚饭", "今天 明天 昨天",
    "今年 明年 去年", "上班 下班", "上课 下课", "哥哥 弟弟", "姐姐 妹妹", "吗 呢 吧", "几 多少", "怎么 怎么样", "想 要",
    "小学 中学", "饭 饭店", "上 下", "前 后", "多 少", "贵 便宜", "冷 热",
  ].map(g => g.split(" "));

  const byHanzi = new Map(WORDS.map(w => [w.hanzi, w]));
  const norm = p => p.toLowerCase().replace(/[\s']/g, "");
  const partners = new Map(); // Wort-Nummer → [{ id, same }]  same = klingt genau gleich
  const add = (a, b, same) => {
    if (a === b) return;
    const list = partners.get(a) || partners.set(a, []).get(a);
    const old = list.find(x => x.id === b);
    if (old) old.same ||= same; else list.push({ id: b, same });
  };
  for (const g of GROUPS) {
    const ws = g.map(h => byHanzi.get(h)).filter(Boolean);
    for (const a of ws) for (const b of ws) add(a.id, b.id, norm(a.pinyin) === norm(b.pinyin));
  }
  const sound = new Map();
  for (const w of WORDS) (sound.get(norm(w.pinyin)) || sound.set(norm(w.pinyin), []).get(norm(w.pinyin))).push(w);
  for (const ws of sound.values()) if (ws.length > 1) for (const a of ws) for (const b of ws) add(a.id, b.id, true);

  const sentences = new Map();
  if (typeof SENTENCES !== "undefined") SENTENCES.forEach((s, i) => { if (WORDS[i]?.hanzi === s.word) sentences.set(i, s); });

  const wordId = noteId => /^hsk1:\d+$/.test(noteId || "") ? +noteId.slice(5) : null;
  return {
    wordId,
    word: id => WORDS[id],
    tier: id => tierOf.get(WORDS[id]?.hanzi) || 2,
    partners: id => partners.get(id) || [],
    sentence: id => sentences.get(id) || null,
  };
})();
