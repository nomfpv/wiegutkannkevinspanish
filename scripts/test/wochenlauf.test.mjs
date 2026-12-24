/* Prüft die Regeln, an denen der Wochenlauf hängt. Ohne Netz: `npm test`. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ordneUrteileZu, falscherFreund } from '../lib/urteile.mjs';
import { holeFolge, abdeckung } from '../lib/folgen.mjs';
import { matchSpanish } from '../lib/spanish.mjs';

const treffer = (es, n, t, verdict, extra = {}) => ({ videoId: 'v', es, key: `v|${es}#${n}`, t, tEnde: t + 1, verdict, ...extra });
const urteile = (zu, neue) => neue.map((h) => zu.ergebnis.get(h)?.verdict ?? null);

test('ein neuer Treffer davor verschiebt die Urteile nicht', () => {
  const alt = [treffer('Hola', 1, 100, 'andere'), treffer('Hola', 2, 500, 'kevin')];
  const neu = [treffer('Hola', 1, 20), treffer('Hola', 2, 100), treffer('Hola', 3, 500)];
  const zu = ordneUrteileZu(alt, neu);
  assert.deepEqual(urteile(zu, neu), [null, 'andere', 'kevin']);
  assert.equal(zu.verwaist.length, 0);
});

test('fällt ein Treffer weg, wird sein Urteil aufgehoben und nicht weitergereicht', () => {
  const alt = [treffer('Hola', 1, 100, 'andere'), treffer('Hola', 2, 500, 'kevin')];
  const neu = [treffer('Hola', 1, 500)];
  const zu = ordneUrteileZu(alt, neu);
  assert.deepEqual(urteile(zu, neu), ['kevin']);
  assert.deepEqual(zu.verwaist.map((h) => h.t), [100]);
});

test('verschobene Zeiten bei gleicher Anzahl behalten ihre Urteile', () => {
  const alt = [treffer('Hola', 1, 100, 'andere'), treffer('Hola', 2, 500, 'kevin')];
  const neu = [treffer('Hola', 1, 110), treffer('Hola', 2, 510)];
  assert.deepEqual(urteile(ordneUrteileZu(alt, neu), neu), ['andere', 'kevin']);
});

test('eine neue Phrase übernimmt das Urteil ihrer Einzelwörter, aber nur ein einstimmiges', () => {
  const neu = [treffer('Tengo veintinueve años', 1, 50, undefined, { tEnde: 53 })];
  const eins = ordneUrteileZu([treffer('Tengo', 1, 50, 'kevin'), treffer('Años', 1, 52, 'kevin')], neu);
  assert.deepEqual(urteile(eins, neu), ['kevin']);
  const zwei = ordneUrteileZu([treffer('Tengo', 1, 50, 'kevin'), treffer('Años', 1, 52, 'andere')], neu);
  assert.deepEqual(urteile(zwei, neu), [null]);
  assert.equal(zwei.verwaist.length, 2);
});

test('falsche Freunde: Schokoriegel und verhörter Podcastname', () => {
  const h = (es, context) => falscherFreund({ es, context });
  assert.ok(h('Bueno', 'manche machen ⟦Bueno⟧ Dubai Chocolate rein'));
  assert.ok(h('El', 'Bienvenidos a ⟦El⟧ Talk mit Dominik'));
  assert.equal(h('Bueno', 'Das heißt, ⟦Bueno⟧ heißt gut.'), null);
  assert.equal(h('El', 'das ist ⟦El⟧ Gato'), null);
});

test('die Weihnachtszeilen aus #434 werden als Ganzes erkannt', () => {
  const es = matchSpanish('Hola, hola. Feliz Navidad. Próspero año y felicidad. Diga').map((h) => h.canon);
  assert.deepEqual(es, ['Hola', 'Hola', 'Feliz Navidad', 'Próspero año y felicidad']);
});

const zeit = (s) => new Date(s * 1000).toISOString().slice(11, 23);
const vtt = (bis) => `WEBVTT\n\n${Array.from({ length: 40 }, (_, i) => `${zeit((bis / 40) * i)} --> ${zeit((bis / 40) * (i + 1))}\nein Satz mit Text\n`).join('\n')}`;
const tag = (vorTagen) => new Date(Date.now() - vorTagen * 86400000).toISOString().slice(0, 10).replace(/-/g, '');
const v = { id: 'abc', url: 'x', duration: 1000 };
const ordner = () => mkdtempSync(join(tmpdir(), 'kev-test-'));

test('Abdeckung misst bis zum letzten Untertitel', () => {
  assert.equal(Math.round(abdeckung(vtt(500), 1000) * 100), 50);
  assert.equal(abdeckung(vtt(500), null), 1);
});

test('halbe Untertitel einer frischen Folge werden nicht gespeichert', () => {
  const cacheDir = ordner();
  const r = holeFolge(v, { cacheDir, laden: () => ({ ok: true, text: vtt(400), uploadDate: tag(0), duration: 1000 }) });
  assert.equal(r.text, '');
  assert.match(r.grund, /40 %/);
  assert.equal(existsSync(join(cacheDir, 'abc.vtt')), false);
});

test('vollständige Untertitel landen mit Datum im Cache und werden nicht neu geladen', () => {
  const cacheDir = ordner();
  holeFolge(v, { cacheDir, laden: () => ({ ok: true, text: vtt(1000), uploadDate: '20261220', duration: 1000 }) });
  const r = holeFolge(v, { cacheDir, laden: () => assert.fail('darf nicht laden') });
  assert.equal(r.ausCache, true);
  assert.equal(r.uploadDate, '20261220');
  assert.deepEqual(readdirSync(cacheDir).sort(), ['abc.json', 'abc.vtt']);
});

test('ein Netzfehler vergisst das bekannte Datum nicht', () => {
  const cacheDir = ordner();
  writeFileSync(join(cacheDir, 'abc.json'), JSON.stringify({ uploadDate: '20240101', duration: 1000 }));
  const r = holeFolge(v, { cacheDir, laden: () => ({ ok: false, text: '', uploadDate: null, duration: null }) });
  assert.equal(r.uploadDate, '20240101');
  assert.equal(JSON.parse(readFileSync(join(cacheDir, 'abc.json'), 'utf8')).uploadDate, '20240101');
});
