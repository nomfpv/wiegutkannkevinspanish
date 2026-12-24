import { useLayoutEffect, useRef, useState } from 'react';
import { useReveal, CountUp, Tafel, springeZu, anzahl } from '../lib/ui';
import { Schnee, istWeihnachtszeit } from '../lib/weihnacht';
import {
  REAL_WORDS, MEHRFACH, WORD_COUNT, REAL_MENTIONS, WORD_BY_ES,
  GROWTH, EPISODES, STAND, FOLGEN,
} from '../lib/data';

/* Die Startseite führt das Argument, sie ist kein zweiter Wortschatz.
   Vier Abschnitte, vier verschiedene Formen:
     1. die Zahl + die Kurve   (Verlauf)
     2. was zuletzt dazukam    (der Fortschritt, der Grund wiederzukommen)
     3. die häufigsten Wörter  (Magnitude)
     4. die Hochrechnung       (Maßstab: wie weit ist das von „Spanisch können")
   Die vollständige Liste gehört auf /wortschatz und steht bewusst nur dort.

   Hier stand früher „Ganze Sätze." — elf Sätze in Überschriftgröße untereinander,
   ein halber Bildschirm pro Stück. Das ist Datenblatt, nicht Startseite: Die
   Sätze stehen jetzt im Wortschatz, wo die vollständige Liste ohnehin lebt. */

const TOP = MEHRFACH.slice(0, 5);

/* Die letzten drei Folgen, in denen überhaupt etwas dazukam. Rückwärts gesucht,
   weil „zuletzt" das ist, wonach jemand die Seite aufruft. */
const ZULETZT = [...FOLGEN].reverse().filter((f) => f.words.length > 0).slice(0, 3);

const firstIdx = GROWTH.findIndex((v) => v > 0);
const firstEp = firstIdx >= 0 ? FOLGEN[firstIdx].ep : null;

/* Letzte Folge mit einem neuen Wort und wie viele Folgen seither ohne vergingen. */
const letzterFund = FOLGEN.reduce((a, f, i) => (f.words.length ? i : a), 0);
const PAUSE = FOLGEN.length - 1 - letzterFund;

/* Reine Podcast-Stunden, aus den Laufzeiten der Folgen summiert. STUNDEN aus
   data.js enthält zusätzlich die YouTube-Videos und gehört deshalb nicht in
   einen Satz über den Podcast. */
const sekunden = (d) => d.split(':').reduce((a, t) => a * 60 + Number(t), 0);
const stunden = (folgen) => Math.round(folgen.reduce((a, f) => a + sekunden(f.dur), 0) / 3600);
const PODCAST_STUNDEN = stunden(FOLGEN);
const STUNDEN_DAVOR = stunden(FOLGEN.slice(0, firstIdx));

/* Nur in der Weihnachtsausgabe zu sehen, gerechnet wird trotzdem. */
const DEZEMBER = FOLGEN.filter((f) => f.date.split('.')[1] === '12');
const DEZEMBER_NEU = DEZEMBER.flatMap((f) => f.words.map((es) => ({ es, f })));

const QUELLE = `automatische Untertitel, ${EPISODES} Folgen Edeltalk. Eigene Auszählung.`;

/* Die frühen Folgen tragen keine Nummer im Titel; dort ist das Jahr die
   ehrlichste Kennung. Siehe denselben Gedanken in Folgen.jsx. */
const kennung = (f) => (f.ep ? `#${f.ep}` : f.date);
const kurz = (f) => (f.ep ? `#${f.ep}` : f.date.split('.').pop());

/* ---------------------------------------------------------------------------
   Hochrechnung. Jede Zahl unten wird gerechnet, keine steht fest im Text —
   nach dem nächsten Datenlauf stimmt der Abschnitt also von allein weiter.
   Tempo = Wörter pro Jahr zwischen der ersten und der letzten ausgewerteten
   Folge. Die Zielgrößen sind gängige Richtwerte für den Grundwortschatz einer
   Stufe, kein Prüfungsstandard; das sagt der Abschnitt auch selbst.
   --------------------------------------------------------------------------- */
const datum = (s) => { const [t, m, j] = s.split('.').map(Number); return new Date(j, m - 1, t); };
const VON = datum(FOLGEN[0].date);
const BIS = datum(FOLGEN[FOLGEN.length - 1].date);
const TAGE = Math.round((BIS - VON) / 86400000);
const PRO_JAHR = WORD_COUNT / (TAGE / 365.25);
const PRO_FOLGE = WORD_COUNT / FOLGEN.length;

const STUFEN = [
  { k: 'A1', ziel: 500, was: 'sich vorstellen, bestellen, nach dem Weg fragen' },
  { k: 'A2', ziel: 1000, was: 'einfache Gespräche über Alltag und Arbeit' },
  { k: 'B1', ziel: 2000, was: 'zusammenhängend erzählen, Meinung begründen' },
  { k: 'B2', ziel: 4000, was: 'fließend diskutieren, auch über Abstraktes' },
].map((s) => ({
  ...s,
  /* Vom Monat der letzten Folge aus gerechnet, nicht vom Jahresanfang. */
  jahr: Math.round(BIS.getFullYear() + BIS.getMonth() / 12 + (s.ziel - WORD_COUNT) / PRO_JAHR),
  anteil: Math.min(1, WORD_COUNT / s.ziel),
}));

const komma = (n, k = 1) => n.toFixed(k).replace('.', ',').replace(/,0$/, '');
const prozent = (a) => komma(a * 100, 1);

/* ---------------------------------------------------------------------------
   Wortschatz über die Zeit. Eine Treppe, keine weiche Kurve — der Wortschatz
   wächst sprunghaft, nicht kontinuierlich.

   Die Folgen vor dem ersten Wort stehen gestaucht in einem grauen Streifen mit
   Achsenbruch. Maßstäblich gezeichnet nahmen sie zwei Drittel der Breite ein und
   zeigten eine Nulllinie.

   Gezeichnet wird in echten Pixeln statt in einer skalierten viewBox. Sonst
   schrumpft die Achsenschrift mit und war auf dem Telefon vier Pixel hoch.

   Bedienung: überfahren, antippen oder ziehen, mit der Tastatur als Regler.
   --------------------------------------------------------------------------- */
const H = 250, padL = 26, padR = 14, padT = 26, padB = 28;

function ProgressChart() {
  const [wahl, setWahl] = useState(null);
  const [W, setW] = useState(560);
  const kasten = useRef(null);

  useLayoutEffect(() => {
    const messen = () => setW(Math.max(240, kasten.current.clientWidth));
    messen();
    const ro = new ResizeObserver(messen);
    ro.observe(kasten.current);
    return () => ro.disconnect();
  }, []);

  const n = GROWTH.length;
  const max = Math.max(1, ...GROWTH);
  const breite = W - padL - padR;
  const stub = Math.max(92, breite * 0.17);
  const bruch = padL + stub;
  const x = (i) => (i < firstIdx
    ? padL + (i / firstIdx) * stub
    : bruch + ((i - firstIdx) / (n - 1 - firstIdx)) * (breite - stub));
  const y = (v) => padT + (1 - v / max) * (H - padT - padB);

  /* Stufenpfad: erst waagerecht bis zur nächsten Folge, dann senkrecht hoch. */
  let d = `M${x(0).toFixed(1)} ${y(GROWTH[0]).toFixed(1)}`;
  for (let i = 1; i < n; i++) d += ` H${x(i).toFixed(1)} V${y(GROWTH[i]).toFixed(1)}`;
  const area = `${d} V${y(0).toFixed(1)} H${x(0).toFixed(1)} Z`;

  const waehle = (i) => setWahl(Math.max(0, Math.min(n - 1, i)));
  const zeige = (e) => {
    const px = e.clientX - kasten.current.getBoundingClientRect().left;
    waehle(px < bruch
      ? Math.floor(((px - padL) / stub) * firstIdx)
      : firstIdx + Math.round(((px - bruch) / (breite - stub)) * (n - 1 - firstIdx)));
  };

  const i = wahl ?? letzterFund;
  const f = FOLGEN[i];
  const stand = `Folge ${f.ep ? `#${f.ep} · ${f.date}` : `vom ${f.date}`} · ${anzahl(f.cumulative, 'Wort', 'Wörter')}`;
  const neu = f.words.length
    ? `neu: ${f.words.slice(0, 3).join(', ')}${f.words.length > 3 ? ` und ${f.words.length - 3} weitere` : ''}`
    : 'nichts Neues';

  const TASTEN = {
    ArrowLeft: i - 1, ArrowDown: i - 1, ArrowRight: i + 1, ArrowUp: i + 1,
    PageDown: i - 10, PageUp: i + 10, Home: 0, End: n - 1,
  };

  return (
    <div className="mt-4">
      <div
        ref={kasten}
        role="slider" tabIndex={0}
        aria-label={`Wortschatz über ${n} Folgen, von 0 auf ${max} Wörter. Folge wählen`}
        aria-valuemin={1} aria-valuemax={n} aria-valuenow={i + 1} aria-valuetext={`${stand}, ${neu}`}
        className="cursor-crosshair select-none"
        style={{ height: H, touchAction: 'pan-y' }}
        onPointerDown={zeige}
        onPointerMove={zeige}
        /* Nach dem Antippen bleibt der Punkt stehen, nur die Maus räumt ab. */
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') setWahl(null); }}
        onKeyDown={(e) => {
          if (!(e.key in TASTEN)) return;
          e.preventDefault();
          waehle(TASTEN[e.key]);
        }}
      >
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="block max-w-full text-apple" aria-hidden="true">
          <rect x={padL} y={padT} width={stub} height={H - padT - padB} fill="rgb(var(--hair) / .35)" />

          {[0, 25, 50].filter((v) => v < max - 5).map((v) => (
            <g key={v}>
              <line x1={padL} y1={y(v)} x2={W - padR} y2={y(v)} stroke="rgb(var(--hair))" strokeWidth="1"
                strokeDasharray={v === 0 ? '0' : '2 4'} />
              <text x={padL - 7} y={y(v) + 4} textAnchor="end" className="font-mono" fontSize="11" fill="rgb(var(--ink-soft))">{v}</text>
            </g>
          ))}

          <text textAnchor="middle" className="font-mono" fontSize="11" fill="rgb(var(--ink-soft))">
            <tspan x={padL + stub / 2} y={y(0) - 34}>{firstIdx} Folgen</tspan>
            <tspan x={padL + stub / 2} y={y(0) - 18}>0 Wörter</tspan>
          </text>

          <path className="chart-area" d={area} fill="currentColor" />
          <path className="chart-line" pathLength="1" d={d} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />

          {/* Achsenbruch: links davon gilt ein anderer Maßstab. */}
          <g stroke="rgb(var(--ink-soft))" strokeWidth="1.25">
            <path d={`M${bruch - 9} ${y(0) + 6} l5 -12 h5 l-5 12 z`} fill="rgb(var(--bg))" stroke="none" />
            <path d={`M${bruch - 9} ${y(0) + 6} l5 -12 M${bruch - 4} ${y(0) + 6} l5 -12`} />
          </g>

          {wahl != null && (
            <g>
              <line x1={x(i)} y1={padT} x2={x(i)} y2={y(0)} stroke="currentColor" strokeWidth="1" opacity=".5" />
              <circle cx={x(i)} cy={y(GROWTH[i])} r="4.5" fill="rgb(var(--bg))" stroke="currentColor" strokeWidth="2" />
            </g>
          )}

          <circle className="chart-dot" cx={x(n - 1)} cy={y(GROWTH[n - 1])} r="4.5" fill="currentColor" />
          <text x={x(n - 1) + 5} y={y(GROWTH[n - 1]) - 11} textAnchor="end" className="font-mono" fontSize="14" fontWeight="600" fill="currentColor">{max}</text>

          {[[0, 'start'], [firstIdx, 'middle'], [n - 1, 'end']].map(([k, anker]) => (
            <text key={k} x={k === n - 1 ? W - 1 : x(k)} y={H - 8} textAnchor={anker} className="font-mono" fontSize="11" fill="rgb(var(--ink-soft))">{kurz(FOLGEN[k])}</text>
          ))}
        </svg>
      </div>

      {/* Lesehilfe statt schwebendem Tooltip. Immer genau zwei Zeilen, damit beim
          Ziehen nichts darunter springt. Ohne Auswahl steht hier der letzte Fund. */}
      <div className="mt-2 font-mono t-label text-ink-soft">
        <p className="truncate text-ink">{stand}</p>
        <p className="truncate">{neu}</p>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   Der Grundwortschatz A1 als Fläche: ein Kästchen je Wort, gefüllt ist, was
   Kevin kann. Die Leere ist die Aussage, deshalb kein Balken.
   --------------------------------------------------------------------------- */
const SPALTEN = 25;
function Feld({ voll, ziel }) {
  const kaestchen = (von, bis) => {
    let d = '';
    for (let k = von; k < bis; k++) d += `M${(k % SPALTEN) * 10 + 1} ${Math.floor(k / SPALTEN) * 10 + 1}h8v8h-8z`;
    return d;
  };
  return (
    <svg viewBox={`0 0 ${SPALTEN * 10} ${Math.ceil(ziel / SPALTEN) * 10}`} className="mt-5 block w-full"
      role="img" aria-label={`${ziel} Kästchen, davon ${voll} gefüllt.`}>
      <path d={kaestchen(voll, ziel)} fill="rgb(var(--hair) / .6)" />
      <path d={kaestchen(0, voll)} fill="rgb(var(--apple))" />
    </svg>
  );
}

export default function Home() {
  useReveal();
  return (
    <div>
      {/* ── 1. Die Zahl und ihr Verlauf ───────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div className="aurora" aria-hidden="true">
          <div className="aur-blob aur-1" />
          <div className="aur-blob aur-2" />
        </div>
        <Schnee />

        <div className="relative z-10 mx-auto max-w-6xl px-6 pb-16 pt-12 lg:pb-24">
          {/* Berichtskopf */}
          <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 border-b border-ink pb-3 font-mono t-label text-ink-soft">
            <p className="text-ink">
              Bericht zum Spanischbestand{istWeihnachtszeit() && ' · Weihnachtsausgabe'}
            </p>
            <p>Stand {STAND}</p>
            <p>n = {EPISODES} Folgen</p>
          </div>

          <div className="mt-10 grid grid-cols-1 items-center gap-12 lg:mt-16 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
            <div data-reveal className="min-w-0">
              <h1 className="text-balance font-semibold t-h1 text-ink">
                Kevin kann <CountUp to={WORD_COUNT} /> Wörter Spanisch.
              </h1>

              <p className="mt-6 max-w-[42ch] t-lead text-pretty text-ink-soft">
                Gezählt wird, was Kevin „Papaplatte“ im Podcast Edeltalk sagt:
                {' '}{REAL_MENTIONS} Nennungen in {PODCAST_STUNDEN} Stunden.
              </p>
              <p className="mt-3 max-w-[42ch] t-lead text-pretty text-ink-soft">
                Bei diesem Tempo erreicht er{' '}
                {/* Kein <a href="#…">: Die Seite läuft auf Hash-Routing. */}
                <button type="button" onClick={() => springeZu('hochrechnung')} className="lnk text-left">
                  die Anfängerstufe {STUFEN[0].k} im Jahr {STUFEN[0].jahr}
                </button>.
              </p>

              <a href="#/wortschatz" className="btn btn-primary btn-lg mt-8">Alle Wörter ansehen</a>
            </div>

            <Tafel nr="Abb. 1" titel="Wortschatz über die Zeit" quelle={QUELLE}>
              <ProgressChart />
              <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-hair pt-4">
                {[
                  ['Erstes Wort', `Folge #${firstEp}`],
                  ['Podcast davor', `${STUNDEN_DAVOR} Stunden`],
                  ['Aktuelle Pause', anzahl(PAUSE, 'Folge', 'Folgen')],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="font-mono t-label text-ink-soft">{k}</dt>
                    <dd className="mt-0.5 t-ui font-semibold text-ink">{v}</dd>
                  </div>
                ))}
              </dl>
            </Tafel>
          </div>

          {istWeihnachtszeit() && (
            <p data-reveal className="mt-14 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-hair pt-4 t-ui text-ink-soft">
              <span className="font-mono t-label text-ink">Sonderauswertung Dezember</span>
              <span>
                {DEZEMBER.length} Dezember-Folgen seit {DEZEMBER[0].date.split('.').pop()},{' '}
                {anzahl(DEZEMBER_NEU.length, 'neues Wort', 'neue Wörter')}
                {DEZEMBER_NEU.length > 0 && <>: {DEZEMBER_NEU.map(({ es, f }, i) => (
                  <span key={es}>{i > 0 && ', '}<span lang="es" className="font-medium text-ink">{es}</span> ({WORD_BY_ES[es].de}, {f.date})</span>
                ))}</>}.
              </span>
            </p>
          )}
        </div>
      </section>

      {/* ── 2. Was zuletzt dazukam — der Fortschritt, sofort sichtbar ──── */}
      <section className="border-y border-hair bg-cloud">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <h2 data-reveal className="text-balance font-semibold t-h2 text-ink">Neu</h2>

          {/* Die jüngste Folge mit Fund bekommt die ganze Breite und die großen
              Chips; die zwei davor stehen kleiner darunter. Ohne diese Abstufung
              sähen drei gleich große Blöcke aus wie eine Liste, und man müsste
              die Folgennummern lesen, um zu wissen, was das Neueste ist. */}
          <Tafel nr="Tab. 1" ebene="h3" className="mt-8" quelle={QUELLE}
            titel={`Die letzten ${ZULETZT.length} Folgen mit neuen Wörtern`}>
          <ol className="mt-5">
            {ZULETZT.map((f, i) => (
              <li
                key={f.n}
                className={'border-t border-hair py-6 first:border-t-0 first:pt-0'
                  + (i === 0 ? ' pb-8' : '')}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <p className={'font-mono text-ink ' + (i === 0 ? 't-ui font-semibold' : 't-meta')}>
                    Folge {kennung(f)}
                    <span className="ml-3 font-sans font-normal text-ink-soft">{f.title}</span>
                  </p>
                  <p className="font-mono t-label text-ink-soft">
                    {f.date} · <span className="font-semibold text-apple">+{f.words.length}</span>
                  </p>
                </div>

                <ul className={'flex flex-wrap gap-2 ' + (i === 0 ? 'mt-4' : 'mt-3')}>
                  {f.words.map((es) => {
                    const w = WORD_BY_ES[es];
                    return (
                      <li
                        key={es}
                        className={'inline-flex items-baseline gap-2 rounded-lg bg-card ring-1 ring-inset ring-apple/30 '
                          + (i === 0 ? 'px-3 py-2' : 'px-2.5 py-1.5')}
                      >
                        <span lang="es" className={'font-medium text-ink ' + (i === 0 ? 't-ui' : 't-meta')}>{es}</span>
                        {w && <span className="t-meta text-ink-soft">{w.de}</span>}
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
          </Tafel>
        </div>
      </section>

      {/* ── 3. Häufigkeit — nur die Wörter, bei denen die Zahl variiert ── */}
      <section className="mx-auto max-w-6xl px-6 py-20 lg:py-24">
        <div className="grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.15fr]">
          <div data-reveal className="max-w-[34ch]">
            <h2 className="text-balance font-semibold t-h2 text-ink">
              Häufigste Wörter
            </h2>
            <p className="mt-4 t-body text-ink-soft">
              {REAL_WORDS.length - MEHRFACH.length} der {REAL_WORDS.length} Wörter
              fielen genau einmal.
            </p>
          </div>

          <Tafel nr="Abb. 2" ebene="h3" titel="Nennungen je Wort" quelle={QUELLE}>
          <dl className="mt-3">
            {TOP.map((w) => (
              <div key={w.es} className="flex items-center gap-4 border-t border-hair py-3.5 first:border-t-0">
                <dt lang="es" className="w-28 shrink-0 t-ui font-medium text-ink sm:w-36">{w.es}</dt>
                <dd className="flex min-w-0 flex-1 items-center gap-3">
                  {/* Kappe rechts flach, links vom Track rund beschnitten —
                      so schreibt es DESIGN.md vor. Ein rounded-full auf der
                      Füllung würde von scaleX verzerrt. */}
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-hair/50">
                    <span className="bar-fill block h-full bg-apple" style={{ '--s': w.count / TOP[0].count }} />
                  </span>
                  <span className="w-8 shrink-0 text-right font-mono t-meta font-medium tabular-nums text-ink">{w.count}×</span>
                </dd>
              </div>
            ))}
          </dl>
          </Tafel>
        </div>
      </section>

      {/* ── 4. Hochrechnung — der Maßstab, den die Zahl allein nicht hat ── */}
      <section id="hochrechnung" className="border-t border-hair">
        <div className="mx-auto max-w-6xl px-6 py-20 lg:py-24">
          <div className="grid grid-cols-1 gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.15fr]">
            <div data-reveal className="max-w-[36ch]">
              <h2 className="text-balance font-semibold t-h2 text-ink">
                Hochrechnung
              </h2>
              <p className="mt-4 t-body text-ink-soft">
                {WORD_COUNT} Wörter in {TAGE} Tagen: {komma(PRO_JAHR)} pro Jahr,{' '}
                {komma(PRO_FOLGE)} pro Folge.
              </p>
              <p className="mt-4 t-body text-ink-soft">
                Bei diesem Tempo: {STUFEN[0].k} im Jahr {STUFEN[0].jahr}.
              </p>

              <details className="mt-5">
                <summary className="cursor-pointer list-none t-meta font-medium lnk">
                  Womit gerechnet wird
                </summary>
                <p className="mt-3 t-meta text-ink-soft">
                  Als Grundwortschatz je Stufe sind {STUFEN.map((s) => s.ziel).join(', ')} Wörter
                  angesetzt. Das sind Richtwerte, kein Prüfungsstandard. Fortgeschrieben
                  wird linear ab {FOLGEN[FOLGEN.length - 1].date}, dem Tag der letzten
                  ausgewerteten Folge.
                </p>
              </details>
            </div>

            <Tafel nr="Abb. 3" ebene="h3" titel={`Grundwortschatz ${STUFEN[0].k}`}
              rechts={`${WORD_COUNT} von ${STUFEN[0].ziel}`}>
              <Feld voll={Math.min(WORD_COUNT, STUFEN[0].ziel)} ziel={STUFEN[0].ziel} />
              <p className="mt-4 font-mono t-label text-ink-soft">Ein Kästchen je Wort. Gefüllt: vorhanden.</p>
            </Tafel>
          </div>

          <Tafel nr="Tab. 2" ebene="h3" className="mt-14" titel="Voraussichtliches Erreichen der Sprachstufen"
            quelle="eigene Berechnung, linear fortgeschrieben. Stufen nach Richtwerten.">
            <table className="mt-3 w-full border-collapse text-left">
              <thead>
                <tr className="font-mono t-label text-ink-soft">
                  <th scope="col" className="py-2 pr-4 font-normal">Stufe</th>
                  <th scope="col" className="py-2 pr-4 text-right font-normal">Wörter</th>
                  <th scope="col" className="py-2 pr-4 text-right font-normal">erreicht</th>
                  <th scope="col" className="py-2 text-right font-normal">Jahr</th>
                </tr>
              </thead>
              <tbody>
                {STUFEN.map((s) => (
                  <tr key={s.k} className="border-t border-hair align-baseline">
                    <th scope="row" className="py-3 pr-4 font-normal">
                      <span className="t-body font-semibold text-ink">{s.k}</span>
                      <span className="block t-meta text-ink-soft sm:ml-4 sm:inline">{s.was}</span>
                    </th>
                    <td className="py-3 pr-4 text-right font-mono t-meta tabular-nums text-ink-soft">{s.ziel}</td>
                    <td className="whitespace-nowrap py-3 pr-4 text-right font-mono t-meta tabular-nums text-ink-soft">{prozent(s.anteil)} %</td>
                    <td className="py-3 text-right font-mono t-body font-semibold tabular-nums text-ink">{s.jahr}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Tafel>
        </div>
      </section>
    </div>
  );
}
