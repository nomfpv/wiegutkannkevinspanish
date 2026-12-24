/* Handgesetzte Sprecher-Urteile über einen neuen Lauf retten.
   -----------------------------------------------------------
   Früher war der Schlüssel allein „das n-te Vorkommen dieses Worts". Kam vorn ein
   Treffer dazu, rutschten alle Urteile dahinter um eine Stelle weiter, still und
   ohne Fehlermeldung. Jetzt entscheidet zuerst die ZEIT, danach erst die Zählung.

   Reihenfolge, jede alte Fundstelle wird höchstens einmal vergeben:
     1. gleiches Wort, höchstens TOLERANZ Sekunden entfernt (nächste zuerst)
     2. gleicher Schlüssel, wenn das Wort in der Folge gleich oft vorkommt.
        Dann hat sich nur der Untertitel verschoben.
     3. anderes Wort an derselben Stelle: Aus „Tengo" + „Años" wurde die Phrase
        „Tengo veintinueve años". Gilt nur, wenn alle alten Urteile dort gleich sind.
   Was danach übrig ist, geht als `verwaist` zurück und wird aufgehoben.
*/

const TOLERANZ = 3;

export function ordneUrteileZu(alte, neue) {
  const ergebnis = new Map();           // neuer Treffer → { verdict, note }
  const frei = new Set(alte.filter((h) => h.verdict));
  const urteil = (h, zusatz) => ({ verdict: h.verdict, note: zusatz ?? (h.note || '') });

  const paare = [];
  for (const n of neue) {
    for (const a of frei) {
      const d = Math.abs(a.t - n.t);
      if (a.videoId === n.videoId && a.es === n.es && d <= TOLERANZ) paare.push([d, a.key === n.key ? 0 : 1, a, n]);
    }
  }
  paare.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  for (const [, , a, n] of paare) {
    if (!frei.has(a) || ergebnis.has(n)) continue;
    ergebnis.set(n, urteil(a));
    frei.delete(a);
  }

  const wort = (h) => `${h.videoId}|${h.es}`;
  const zaehle = (liste) => {
    const m = new Map();
    for (const h of liste) m.set(wort(h), (m.get(wort(h)) || 0) + 1);
    return m;
  };
  const altZahl = zaehle(alte), neuZahl = zaehle(neue);
  const nachKey = new Map([...frei].map((a) => [a.key, a]));
  for (const n of neue) {
    const a = nachKey.get(n.key);
    if (ergebnis.has(n) || !a || !frei.has(a) || altZahl.get(wort(n)) !== neuZahl.get(wort(n))) continue;
    ergebnis.set(n, urteil(a));
    frei.delete(a);
  }

  for (const n of neue) {
    if (ergebnis.has(n)) continue;
    const dort = [...frei].filter((a) => a.videoId === n.videoId && a.t >= n.t - 0.5 && a.t <= (n.tEnde ?? n.t) + 0.5);
    if (!dort.length || new Set(dort.map((a) => a.verdict)).size !== 1) continue;
    ergebnis.set(n, urteil(dort[0], `übernommen von „${dort.map((a) => a.es).join(' ')}" an derselben Stelle`));
    for (const a of dort) frei.delete(a);
  }

  return { ergebnis, verwaist: [...frei] };
}

/* Treffer, die nach Spanisch aussehen und keins sind. Gilt NUR für neue Treffer
   ohne Urteil. Sie bleiben als „andere" in der Datei stehen und lassen sich dort
   von Hand umdrehen. Alle Beispiele stammen aus echten Folgen. */
const FALSCHE_FREUNDE = [
  {
    es: 'Bueno',
    re: /kinder|schoko|choco|riegel|dubai|duplo|milka|nutella|adventskalender/i,
    note: 'automatisch verworfen: der Schokoriegel, nicht das Wort',
  },
  { es: 'El', re: /⟦el⟧ talk/i, note: 'automatisch verworfen: „El Talk" ist der verhörte Edeltalk' },
];

export function falscherFreund(h) {
  const i = h.context.indexOf('⟦');
  const nah = h.context.slice(Math.max(0, i - 60), i + h.es.length + 62);
  return FALSCHE_FREUNDE.find((f) => f.es === h.es && f.re.test(nah))?.note ?? null;
}
