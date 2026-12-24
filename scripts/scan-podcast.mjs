#!/usr/bin/env node
/* Sprecher-Prüfung für die PODCAST-Treffer
   ---------------------------------------
   Warum das nötig ist: Der Edeltalk hat ZWEI Sprecher, Dominik und Kevin.
   Die YouTube-Untertitel kennen keine Sprecher. Die Seite behauptet aber
   „Kevin kann X Wörter Spanisch" — also darf nicht zählen, was Dominik sagt.
   Belegtes Beispiel aus Folge #345: „Herzlich willkommen zum Edeltalk,
   zusammen mit Dominik uuuuund Kevin. Hola, qué tal? Ich will direkt
   überprüfen, wie haben sich DEINE Spanischkenntnisse verbessert?" — dieses
   „Hola qué tal" ist eindeutig Dominik, wurde bisher aber Kevin gutgeschrieben.

   Gleiche Mechanik wie scan-channels.mjs:
     verdict: "auto"    → neu gefunden, automatisch Kevin zugeordnet → zählt,
                          kommt aber NICHT ins Soundboard (nicht nachgehört)
     verdict: "kevin"   → Kevin sagt es, von Hand geprüft → zählt + Soundboard
     verdict: "andere"  → Dominik, ein Gast, oder kein echter Treffer
     verdict: null      → ungeprüft (zählt NICHT) — gibt es seit 26.10.2026
                          nicht mehr, jeder neue Treffer bekommt "auto"

   Gesetzte verdicts überleben einen erneuten Lauf (Zuordnung nach Zeit und Wort,
   siehe lib/urteile.mjs). Findet ein Urteil seine Stelle nicht wieder, bleibt es
   unter `verwaist` in der Datei und wird beim nächsten Lauf erneut versucht.

   Was dieser Lauf NICHT tut:
     - mit einer unlesbaren podcast-hits.json weitermachen (alle Urteile wären weg)
     - Treffer einer Folge löschen, nur weil ihre Untertitel gerade nicht laden
     - eine junge Folge ohne Untertitel aufnehmen. Sie gilt als „noch nicht so weit"

   Optionen:
     --limit N     nur die N neuesten Folgen (Default: alle). Der Rest der Datei
                   bleibt unverändert stehen.
     --no-cache    Untertitel nicht aus dem Cache lesen
*/

import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fetchPlaylist, hitsWithContext } from './lib/spanish.mjs';
import { CHANNEL_URL, holeFolge, istJung, schreibeGanz } from './lib/folgen.mjs';
import { ordneUrteileZu, falscherFreund } from './lib/urteile.mjs';

const DATA_DIR = join(process.cwd(), 'scripts', 'data');
const HITS_FILE = join(DATA_DIR, 'podcast-hits.json');
/* So viele bekannte Folgen dürfen in der Videoliste fehlen (gelöscht, privat).
   Fehlen mehr, hat YouTube eine unvollständige Liste geliefert. */
const MAX_VERSCHWUNDEN = 2;

const args = process.argv.slice(2);
const LIMIT = args.includes('--limit') ? Number(args[args.indexOf('--limit') + 1]) || 2000 : 2000;
const USE_CACHE = !args.includes('--no-cache');

mkdirSync(DATA_DIR, { recursive: true });

let alt = { folgen: [], hits: [], verwaist: [] };
if (existsSync(HITS_FILE)) {
  try {
    alt = { verwaist: [], ...JSON.parse(readFileSync(HITS_FILE, 'utf8')) };
    if (!Array.isArray(alt.folgen) || !Array.isArray(alt.hits)) throw new Error('folgen oder hits fehlt');
  } catch (err) {
    console.error(`❌ ${HITS_FILE} ist nicht lesbar (${err.message}).`);
    console.error('   Abbruch: Darin stehen alle Sprecher-Urteile. Erst mit git wiederherstellen.');
    process.exit(1);
  }
}
const gruppiere = (liste) => {
  const m = new Map();
  for (const h of liste) { if (!m.has(h.videoId)) m.set(h.videoId, []); m.get(h.videoId).push(h); }
  return m;
};
const altHits = gruppiere(alt.hits), altVerwaist = gruppiere(alt.verwaist);
const altFolgen = new Map(alt.folgen.map((f) => [f.id, f]));

const videos = fetchPlaylist(CHANNEL_URL, LIMIT).slice(0, LIMIT);
console.log(`🎙  Prüfe ${videos.length} Edeltalk-Folgen auf Sprecher…\n`);

const gelistet = new Set(videos.map((v) => v.id));
const nichtGelistet = alt.folgen.filter((f) => !gelistet.has(f.id));
/* Weniger Videos als angefragt heisst: Das IST der ganze Kanal. */
const ganzerKanal = videos.length < LIMIT;
if (ganzerKanal && nichtGelistet.length > MAX_VERSCHWUNDEN) {
  console.error(`❌ ${nichtGelistet.length} bekannte Folgen fehlen in der Videoliste. Die Liste ist unvollständig, Abbruch.`);
  process.exit(1);
}

const allHits = [];
const folgen = [];
const verwaist = [];
let gerettet = 0;

for (let i = 0; i < videos.length; i++) {
  const v = videos[i];
  const kopf = `[${i + 1}/${videos.length}] ${v.title}`;
  const vorher = altHits.get(v.id) || [], vorherVerwaist = altVerwaist.get(v.id) || [];
  const { text: vtt, uploadDate, grund } = holeFolge(v, { cache: USE_CACHE });

  if (!vtt) {
    if (vorher.length || vorherVerwaist.length) {
      folgen.push(altFolgen.get(v.id) || { id: v.id, title: v.title });
      allHits.push(...vorher);
      verwaist.push(...vorherVerwaist);
      gerettet += vorher.length;
      console.log(`${kopf} — ${grund}, ${vorher.length} alte Treffer behalten`);
    } else if (altFolgen.has(v.id) || !istJung(uploadDate)) {
      folgen.push({ id: v.id, title: v.title });
      console.log(`${kopf} — ${grund}`);
    } else console.log(`${kopf} — ${grund}, noch nicht aufgenommen`);
    continue;
  }

  folgen.push({ id: v.id, title: v.title });
  const hits = hitsWithContext(vtt, { id: v.id });
  const zu = ordneUrteileZu([...vorher, ...vorherVerwaist], hits);
  /* Automatische Urteile ohne Fundstelle sind kein Verlust, von Hand gesetzte schon. */
  verwaist.push(...zu.verwaist.filter((h) => h.verdict !== 'auto' && !/^(geerbt|automatisch)/.test(h.note || '')));

  const urteil = zu.ergebnis;
  const anker = hits.filter((h) => !h.baustein);
  for (const h of anker) {
    if (urteil.has(h)) continue;
    const falsch = falscherFreund(h);
    urteil.set(h, falsch ? { verdict: 'andere', note: falsch }
      : { verdict: 'auto', note: 'automatisch Kevin zugeordnet, nicht nachgehört' });
  }

  /* Satzbausteine (un, una, de, grande …) erben den Sprecher ihres Ankers:
     Sie stehen per Definition im selben Satz, also spricht sie dieselbe Person.
     Das erspart hunderte Handprüfungen, ohne etwas zu erfinden. */
  for (const h of hits) {
    if (urteil.has(h)) continue;
    const falsch = falscherFreund(h);
    if (falsch) { urteil.set(h, { verdict: 'andere', note: falsch }); continue; }
    let bester = null, dist = Infinity;
    for (const a of anker) {
      const d = Math.abs(a.t - h.t);
      if (d < dist) { dist = d; bester = urteil.get(a); }
    }
    urteil.set(h, !bester || bester.verdict === 'auto'
      ? { verdict: 'auto', note: 'automatisch Kevin zugeordnet, nicht nachgehört' }
      : { verdict: bester.verdict, note: `geerbt vom Anker im selben Satz (${bester.verdict})` });
  }

  for (const h of hits) allHits.push({ ...h, folgeTitel: v.title, ...urteil.get(h) });
  console.log(`${kopf} — ${hits.length} Treffer`);
}

/* Nicht angefragte Folgen (--limit) unverändert übernehmen. */
if (!ganzerKanal) {
  for (const f of nichtGelistet) {
    folgen.push(f);
    allHits.push(...(altHits.get(f.id) || []));
    verwaist.push(...(altVerwaist.get(f.id) || []));
  }
} else {
  for (const f of nichtGelistet) console.log(`⚠ Nicht mehr auf dem Kanal: ${f.title} (${(altHits.get(f.id) || []).length} Treffer entfallen)`);
}

schreibeGanz(HITS_FILE, JSON.stringify({
  stand: new Date().toISOString(),
  hinweis: 'verdict: "kevin" = zählt + Soundboard | "auto" = zählt, kein Soundboard | "andere" = Dominik/Gast/kein Treffer | null = ungeprüft (zählt nicht)',
  folgen,
  hits: allHits,
  ...(verwaist.length ? { verwaist } : {}),
}, null, 2));

const offen = allHits.filter((h) => !h.verdict || h.verdict === 'auto').length;
console.log(`\n📋 ${allHits.length} Treffer in ${folgen.length} Folgen → ${HITS_FILE}`);
console.log(`   ${offen} nicht von Hand geprüft (auto/null).`);
if (gerettet) console.log(`   ${gerettet} Treffer ohne erreichbare Untertitel unverändert behalten.`);
if (verwaist.length) console.log(`   ⚠ ${verwaist.length} Urteile ohne Fundstelle, unter „verwaist" aufgehoben.`);
