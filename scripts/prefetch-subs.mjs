#!/usr/bin/env node
/* Untertitel-Vorratsholer
   ------------------------
   Lädt die deutschen Auto-Untertitel ALLER Kanalvideos in den Cache und legt
   je Video eine <id>.json mit Datum und Dauer daneben. Danach laufen
   scan-podcast.mjs und build-data.mjs komplett aus dem Cache, also schnell.

   Warum getrennt vom Rest: Ein Volldurchlauf über alle Folgen dauert Stunden.
   Bricht er in der Mitte ab, soll nichts verloren gehen — deshalb ein eigener
   Lauf, der ausschliesslich holt, jeden Treffer sofort auf Platte schreibt und
   beim naechsten Start dort weitermacht, wo er aufgehoert hat.

   Nutzung:
     node scripts/prefetch-subs.mjs             # alles, was noch fehlt
     node scripts/prefetch-subs.mjs --limit 50  # nur die 50 neuesten
     node scripts/prefetch-subs.mjs --status s.json
         schreibt dazu, welche Folgen noch nicht in podcast-hits.json stehen und
         welche davon schon Untertitel haben. Danach richtet sich der Wochenlauf.
*/

import { writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fetchPlaylist } from './lib/spanish.mjs';
import { CHANNEL_URL, holeFolge, istJung } from './lib/folgen.mjs';

const args = process.argv.slice(2);
const wert = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const LIMIT = Number(wert('--limit')) || 2000;
const STATUS = wert('--status');

const videos = fetchPlaylist(CHANNEL_URL, LIMIT).slice(0, LIMIT);
console.log(`Kanal: ${videos.length} Videos.\n`);

let geholt = 0, cache = 0;
const fehlend = [], stand = new Map();

for (let i = 0; i < videos.length; i++) {
  const v = videos[i];
  let r;
  try { r = holeFolge(v); } catch (err) { r = { text: '', uploadDate: null, grund: err.message }; }
  stand.set(v.id, r);
  if (r.text && r.ausCache) { cache++; continue; }
  const kopf = `[${i + 1}/${videos.length}] ${v.title.slice(0, 58)} …`;
  if (r.text) { geholt++; console.log(`${kopf} ok (${Math.round(r.text.length / 1024)} kB)`); }
  else { fehlend.push(`${v.id}  ${v.title}`); console.log(`${kopf} ${r.grund}`); }
}

console.log(`\nFertig. neu geholt: ${geholt} | schon im Cache: ${cache} | ohne Untertitel: ${fehlend.length}`);
if (fehlend.length) {
  console.log('\nOhne Untertitel:');
  for (const f of fehlend) console.log('  ' + f);
}

if (STATUS) {
  const bekannt = new Set(JSON.parse(readFileSync(
    join(process.cwd(), 'scripts', 'data', 'podcast-hits.json'), 'utf8')).folgen.map((f) => f.id));
  const neu = videos.filter((v) => !bekannt.has(v.id)).map((v) => {
    const r = stand.get(v.id);
    return { id: v.id, title: v.title, uploadDate: r.uploadDate, bereit: !!r.text || !istJung(r.uploadDate), grund: r.grund };
  });
  writeFileSync(STATUS, JSON.stringify({ videos: videos.length, neu }, null, 2), 'utf8');
}
