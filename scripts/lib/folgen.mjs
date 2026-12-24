/* Eine Folge holen: Cache, Untertitel, Metadaten.
   ------------------------------------------------
   Gemeinsam für prefetch-subs, scan-podcast und build-data. Vorher hatte jedes
   der drei seine eigene Fassung, und nur eine davon schrieb das Datum mit. Fehlte
   es, sortierte build-data die ganze Lernkurve ohne Datum.

   Drei Regeln:
     1. Alles wird erst daneben geschrieben und dann umbenannt. Ein Abbruch
        hinterlässt nie eine halbe Datei, die für immer als „fertig" gilt.
     2. Frische Untertitel müssen bis zum Ende der Folge reichen. YouTube
        liefert kurz nach der Veröffentlichung gelegentlich nur einen Teil.
     3. Eine junge Folge ohne Untertitel ist „noch nicht so weit", keine Folge
        ohne Spanisch. Erst nach FRIST_TAGE gilt sie als endgültig stumm (#308).
*/

import { writeFileSync, readFileSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fetchSubs, fetchMeta } from './spanish.mjs';

export const CHANNEL_URL = 'https://www.youtube.com/@edeltalkpodcast/videos';
export const CACHE_DIR = join(tmpdir(), 'kevin-es-cache');
export const FRIST_TAGE = 21;
/* Alle 246 Transkripte im Bestand reichen bis mindestens 99,5 % der Laufzeit. */
const MIN_ABDECKUNG = 0.9;
const MIN_ZEICHEN = 500;
/* So lange gilt „hat keine Untertitel" ohne neue Nachfrage, damit scan und
   build direkt nach dem Vorratsholer nicht dieselbe Folge noch zweimal laden. */
const LEER_GILT_MS = 20 * 60 * 1000;

export function schreibeGanz(datei, inhalt) {
  const neben = `${datei}.${process.pid}.neu`;
  writeFileSync(neben, inhalt, 'utf8');
  renameSync(neben, datei);
}

export function alterInTagen(uploadDate) {
  if (!/^\d{8}$/.test(uploadDate || '')) return null;
  const d = Date.UTC(+uploadDate.slice(0, 4), +uploadDate.slice(4, 6) - 1, +uploadDate.slice(6, 8));
  return (Date.now() - d) / 86400000;
}

/* Unbekanntes Alter zählt als jung: lieber nächste Stunde noch einmal fragen
   als eine Folge fälschlich als „ohne Spanisch" aufnehmen. */
export function istJung(uploadDate) {
  const tage = alterInTagen(uploadDate);
  return tage === null || tage < FRIST_TAGE;
}

/* Anteil der Laufzeit, bis zu dem der letzte Untertitel reicht. */
export function abdeckung(vtt, duration) {
  if (!duration) return 1;
  let ende = 0;
  for (const m of vtt.matchAll(/--> (?:(\d+):)?(\d+):(\d+)/g)) {
    ende = Math.max(ende, (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3]);
  }
  return ende / duration;
}

function liesMeta(datei) {
  try { return JSON.parse(readFileSync(datei, 'utf8')) || {}; } catch { return {}; }
}

/* → { text, uploadDate, duration, ausCache, grund } — text ist '' ohne Untertitel. */
export function holeFolge(v, { cache = true, cacheDir = CACHE_DIR, laden = fetchSubs, ladeMeta = fetchMeta } = {}) {
  const vttDatei = join(cacheDir, `${v.id}.vtt`);
  const metaDatei = join(cacheDir, `${v.id}.json`);
  if (cache) mkdirSync(cacheDir, { recursive: true });
  const alt = cache ? liesMeta(metaDatei) : {};
  const merke = (m) => { if (cache) schreibeGanz(metaDatei, JSON.stringify(m)); };

  if (cache && existsSync(vttDatei)) {
    const text = readFileSync(vttDatei, 'utf8');
    if (text.length > MIN_ZEICHEN && text.trimStart().startsWith('WEBVTT')) {
      let { uploadDate = null, duration = null } = alt;
      if (!uploadDate) {
        const m = ladeMeta(v.url);
        uploadDate = m.uploadDate;
        duration = duration ?? m.duration;
        if (uploadDate) merke({ uploadDate, duration: duration ?? v.duration });
      }
      return { text, uploadDate, duration: duration ?? v.duration, ausCache: true, grund: null };
    }
  }

  if (alt.leerSeit && Date.now() - alt.leerSeit < LEER_GILT_MS) {
    return { text: '', uploadDate: alt.uploadDate ?? null, duration: alt.duration ?? v.duration, ausCache: true, grund: alt.grund };
  }

  const r = laden(v.url);
  const uploadDate = r.uploadDate ?? alt.uploadDate ?? null;
  const duration = r.duration ?? alt.duration ?? v.duration;

  let grund = null;
  if (!r.ok || r.text.trim().length <= MIN_ZEICHEN) grund = 'keine Untertitel';
  else {
    const a = abdeckung(r.text, duration);
    if (a < MIN_ABDECKUNG && istJung(uploadDate)) grund = `Untertitel erst bis ${Math.round(a * 100)} % der Folge`;
  }
  if (grund) {
    merke({ uploadDate, duration, leerSeit: Date.now(), grund });
    return { text: '', uploadDate, duration, ausCache: false, grund };
  }
  if (cache) schreibeGanz(vttDatei, r.text);
  merke({ uploadDate, duration });
  return { text: r.text, uploadDate, duration, ausCache: false, grund: null };
}
