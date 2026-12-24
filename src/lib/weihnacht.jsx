/* Weihnachtsausgabe: Lichterkette unter der Kopfzeile, Mütze auf der Wortmarke,
   Schnee auf der Startseite und auf den Linien der Tafeln, Tannen über dem
   Fußbereich, dazu die Sonderauswertung Dezember in Home.jsx. Der Text bleibt
   trocken, die Zahlen bleiben echt.

   Hängt am Datum des Besuchers und verschwindet nach dem 6. Januar von selbst;
   dafür braucht es keinen neuen Build. Alles hier ist Dekoration: aria-hidden,
   ohne Zeigerereignisse, und bei reduzierter Bewegung steht es still (der
   Schnee entfällt dann ganz). Die Regeln dazu stehen in index.html. */

export function istWeihnachtszeit(d = new Date()) {
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
}

/* Schaltet die reinen CSS-Teile frei (Schneehauben, siehe index.html). */
document.documentElement.classList.toggle('weihnacht', istWeihnachtszeit());

/* Sitzt schief auf dem k der Wortmarke. Das Elternelement ist `relative`. */
export function Muetze() {
  if (!istWeihnachtszeit()) return null;
  return (
    <svg className="muetze" width="17" height="14" viewBox="0 0 17 14" aria-hidden="true">
      <path d="M3 10.5 C3.5 5 7 1.5 11 2 C13.5 2.3 15 4.5 15 7 C13.5 5.8 12.6 5.8 12 6.4 L13 10.5 Z" fill="rgb(var(--no))" />
      <rect x="1.5" y="9.6" width="13" height="3.6" rx="1.8" fill="rgb(var(--schnee-fest))" stroke="rgb(var(--ink-soft) / .45)" strokeWidth=".6" />
      <circle cx="15" cy="7.8" r="1.8" fill="rgb(var(--schnee-fest))" stroke="rgb(var(--ink-soft) / .45)" strokeWidth=".6" />
    </svg>
  );
}

/* Ein Stück Waldrand, 320 breit. [Mitte, Höhe, halbe Breite]; die Bäume bleiben
   innerhalb der Kante, damit sich die Stücke lückenlos aneinanderreihen. */
const BAEUME = [[18, 30, 11], [44, 44, 15], [70, 26, 10], [104, 36, 13], [150, 24, 9], [172, 40, 14], [200, 29, 11], [246, 46, 16], [276, 32, 12], [302, 22, 9]];
const STUECKE = Array.from({ length: 12 }, (_, i) => i);
const baum = ([x, h, b]) => {
  const o = 50 - h;
  const s = (t, w) => `L${x + b * w} ${o + h * t} L${x + b * w * 0.5} ${o + h * t}`;
  const l = (t, w) => `L${x - b * w * 0.5} ${o + h * t} L${x - b * w} ${o + h * t}`;
  return `M${x} ${o} ${s(0.36, 0.55)} ${s(0.64, 0.8)} L${x + b} ${o + h * 0.92} L${x + 1.5} ${o + h * 0.92} V50 H${x - 1.5} V${o + h * 0.92} L${x - b} ${o + h * 0.92} L${x - b * 0.4} ${o + h * 0.64} L${x - b * 0.8} ${o + h * 0.64} L${x - b * 0.275} ${o + h * 0.36} L${x - b * 0.55} ${o + h * 0.36} Z`;
};
const spitze = ([x, h, b]) => {
  const o = 50 - h;
  return `M${x} ${o} L${x + b * 0.36} ${o + h * 0.235} L${x + b * 0.12} ${o + h * 0.19} L${x - b * 0.08} ${o + h * 0.26} L${x - b * 0.36} ${o + h * 0.235} Z`;
};
const WALD = BAEUME.map(baum).join('');
const SPITZEN = BAEUME.map(spitze).join('');

export function Tannen() {
  if (!istWeihnachtszeit()) return null;
  return (
    <div className="tannen" aria-hidden="true">
      {STUECKE.map((i) => (
        <svg key={i} width="320" height="50" viewBox="0 0 320 50" className="shrink-0">
          <path d={WALD} fill="rgb(var(--tanne))" />
          <path d={SPITZEN} fill="rgb(var(--schnee-fest))" />
        </svg>
      ))}
    </div>
  );
}

/* Ein Kettenglied mit vier Lampen. Die Glieder schließen nahtlos aneinander an,
   deshalb beginnt und endet das Kabel auf derselben Höhe. */
const LAMPEN = [
  [20, 9.5, 'rgb(var(--no))'],
  [60, 9.5, 'rgb(var(--lampe))'],
  [100, 9.5, 'rgb(var(--ok))'],
  [140, 9.5, 'rgb(var(--apple))'],
];
const GLIEDER = Array.from({ length: 24 }, (_, i) => i);

export function Lichterkette() {
  if (!istWeihnachtszeit()) return null;
  return (
    <div className="lichterkette" aria-hidden="true">
      {GLIEDER.map((g) => (
        <svg key={g} width="160" height="26" viewBox="0 0 160 26" className="shrink-0">
          <path d="M0 0 Q20 14 40 0 Q60 14 80 0 Q100 14 120 0 Q140 14 160 0" fill="none" stroke="rgb(var(--ink-soft) / .55)" strokeWidth="1" />
          {LAMPEN.map(([x, y, farbe], i) => (
            <g key={x}>
              <rect x={x - 1.75} y={y - 3} width="3.5" height="3.5" fill="rgb(var(--ink-soft))" />
              <ellipse className="lampe" cx={x} cy={y + 4} rx="3" ry="4.4" fill={farbe} style={{ animationDelay: `${-((g * 4 + i) * 0.7) % 4}s` }} />
            </g>
          ))}
        </svg>
      ))}
    </div>
  );
}

/* Feste, unregelmäßig verteilte Werte statt Math.random(): So springt der
   Schnee nicht, wenn die Seite neu zeichnet. */
const FLOCKEN = Array.from({ length: 30 }, (_, i) => {
  const r = (k) => ((i + 1) * k) % 1;
  /* Jede vierte ist ein ausgezeichneter Stern statt eines Punkts. */
  const stern = i % 4 === 0;
  return { stern, links: r(0.618) * 100, groesse: stern ? 9 + r(0.377) * 6 : 2.5 + r(0.377) * 3, dauer: 11 + r(0.713) * 11, start: -r(0.839) * 22 };
});

export function Schnee() {
  if (!istWeihnachtszeit()) return null;
  return (
    <div className="schnee" aria-hidden="true">
      {FLOCKEN.map((f, i) => (
        <i key={i} className={f.stern ? 'stern' : undefined} style={{ left: `${f.links}%`, '--g': `${f.groesse}px`, animationDuration: `${f.dauer}s`, animationDelay: `${f.start}s` }} />
      ))}
    </div>
  );
}
