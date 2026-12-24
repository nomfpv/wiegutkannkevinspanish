/* Schreibt src/lib/luecken.js: spanische Wörter, nach denen gesucht wurde und
 * die von Kevin nicht belegt sind.  Läuft bei `npm run build` mit.
 *
 * Gelistet wird nur, was im Suchwörterbuch steht (scripts/lib/spanish.mjs,
 * tier "real"). Ein Wort, das dort fehlt, wurde nie gesucht. Dass es nirgends
 * auftaucht, sagt dann nichts über Kevin aus. Deshalb steht zum Beispiel
 * Freitag (viernes) nicht in der Liste.
 *
 * Braucht weder Netz noch yt-dlp.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BAUSTEIN_SET, CANON, ES_DE, PHRASE_LIST, tierFor } from './lib/spanish.mjs';
import { WORDS } from '../src/lib/data.js';

const ZIEL = join(process.cwd(), 'src', 'lib', 'luecken.js');
const klein = (s) => s.toLowerCase();

/* Auch die Teile belegter Wendungen gelten als belegt: Wer „Disculpe señora"
   gesagt hat, hat „Señora" gesagt, selbst wenn das Wort keinen eigenen
   Eintrag hat. */
const BELEGT = WORDS.map((w) => ` ${klein(w.es)} `);
const istBelegt = (es) => BELEGT.some((b) => b.includes(` ${klein(es)} `));

/* Satzbausteine (el, en, mi …) bleiben draußen: Nach ihnen wird nur in der Nähe
   anderer spanischer Wörter gesucht, „nicht belegt" wäre dort zu viel gesagt. */
const LUECKEN = [...new Set([...CANON.values(), ...PHRASE_LIST.map((p) => p.canon)])]
  .filter((es) => tierFor(es) === 'real' && !BAUSTEIN_SET.has(klein(es)) && !istBelegt(es))
  .map((es) => ({ es, de: ES_DE[klein(es)] }));

if (!LUECKEN.length || LUECKEN.some((l) => !l.de)) {
  console.error('❌ luecken.js nicht geschrieben: Liste leer oder Übersetzung fehlt.');
  process.exit(1);
}

writeFileSync(
  ZIEL,
  `/* Erzeugt von scripts/build-luecken.mjs — nicht von Hand ändern.
   Gesuchte spanische Wörter, die von Kevin nicht belegt sind. */\n\n`
  + 'export const LUECKEN = ' + JSON.stringify(LUECKEN, null, 1) + ';\n',
  'utf8'
);
console.log(`  ${LUECKEN.length} gesuchte Wörter ohne Beleg → src/lib/luecken.js`);
