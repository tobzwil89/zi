// Erinnerungsdienst: läuft stündlich als GitHub Action.
// Liest den Lernstand aus dem Gist und schickt jedem Gerät, dessen Erinnerungszeit jetzt ist,
// eine Push-Mitteilung, falls heute (Lerntag ab 4 Uhr) noch keine Karte bewertet wurde.
import webpush from "web-push";

const VAPID_PUBLIC = "BCXxTXIHvO4EQixPrneyC9MgUngph5MgEsvUEymZpengnD8vATcy6bGw8q_kQFxc3Dd2462Uzq3a0Pmkm5pmiqc";
const { GIST_ID, VAPID_PRIVATE, GH_TOKEN, FORCE } = process.env;
const now = Date.now();

if (!GIST_ID || !VAPID_PRIVATE) { console.log("GIST_ID oder VAPID_PRIVATE fehlt, nichts zu tun."); process.exit(0); }

const res = await fetch(`https://api.github.com/gists/${GIST_ID}`, {
  headers: { Accept: "application/vnd.github+json", ...(GH_TOKEN ? { Authorization: `Bearer ${GH_TOKEN}` } : {}) },
});
if (!res.ok) { console.log("Gist nicht lesbar:", res.status); process.exit(1); }
const file = (await res.json()).files?.["zi-lernstand.json"];
if (!file) { console.log("Im Gist ist noch kein Lernstand."); process.exit(0); }
const data = JSON.parse(file.truncated ? await (await fetch(file.raw_url)).text() : file.content);

// Uhrzeit und Lerntag in der Zeitzone des Geräts
const local = (ts, tz) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(ts).map(x => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour, minute: +p.minute };
};
const studyDay = (ts, tz) => local(ts - 4 * 3600e3, tz).day; // Lerntag beginnt um 4 Uhr

webpush.setVapidDetails("https://tobzwil89.github.io/zi/", VAPID_PUBLIC, VAPID_PRIVATE);

for (const [id, d] of Object.entries(data.push || {})) {
  if (!d.on || !d.sub) continue;
  const tz = d.tz || "Europe/Berlin";
  const t = local(now, tz);
  // Der Lauf startet um :50; alles ab :30 zählt zur nächsten vollen Stunde (GitHub startet oft etwas später)
  const target = t.minute >= 30 ? (t.hour + 1) % 24 : t.hour;
  if (!FORCE && target !== d.hour) { console.log(`${id}: Erinnerung um ${d.hour} Uhr, jetzt ${t.hour}:${String(t.minute).padStart(2, "0")} – nicht dran.`); continue; }

  const today = studyDay(now, tz);
  const learned = (data.revlog || []).some(e => studyDay(e[0], tz) === today);
  if (learned && !FORCE) { console.log(`${id}: heute schon gelernt.`); continue; }

  const hoursLeft = ((28 - t.hour) % 24 || 24) - t.minute / 60;
  const due = Object.values(data.cards || {}).filter(c => !c.isNew && c.due < now + hoursLeft * 3600e3).length;
  const body = due ? `${due} ${due === 1 ? "Karte wartet" : "Karten warten"}. Ein paar Minuten reichen.` : "Zeit für ein paar neue Wörter.";
  try {
    await webpush.sendNotification(d.sub, JSON.stringify({ title: "Heute noch nicht gelernt", body, url: "./" }), { TTL: 3 * 3600 });
    console.log(`${id}: Erinnerung geschickt (${body})`);
  } catch (e) {
    console.log(`${id}: Senden fehlgeschlagen (${e.statusCode || e.message}). ${e.statusCode === 410 || e.statusCode === 404 ? "Erinnerung in der App neu einschalten." : ""}`);
  }
}
