/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { ar } from '../src/i18n/ar';
import { en } from '../src/i18n/en';
import { es } from '../src/i18n/es';
import { fr } from '../src/i18n/fr';
import { LANGUAGE_NAMES, LANGUAGES, isRtl, pickLanguage } from '../src/i18n';
import { pt } from '../src/i18n/pt';
import { ru } from '../src/i18n/ru';
import { sw } from '../src/i18n/sw';

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((out, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string' ? { ...out, [path]: value } : { ...out, ...flatten(value, path) };
  }, {});
}

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : /\.tsx?$/.test(name) ? [path] : [];
  });
}

const english = flatten(en as unknown as Tree);
const others = { fr, es, pt, ar, ru, sw } as unknown as Record<string, Tree>;

// The CLDR plural forms each language needs beyond English's one/other.
const EXTRA_PLURALS: Record<string, string[]> = { fr: [], es: ['many'], pt: ['many'], ar: ['zero', 'two', 'few', 'many'], ru: ['few', 'many'], sw: [] };
const holes = (text: string) => (text.match(/{{\w+}}/g) ?? []).sort();

it('offers every language it has text for, each in its own name', () => {
  expect([...LANGUAGES].sort()).toEqual(['en', ...Object.keys(others)].sort());
  for (const code of LANGUAGES) expect(LANGUAGE_NAMES[code].length).toBeGreaterThan(0);
  expect(isRtl('ar')).toBe(true);
  expect(LANGUAGES.filter(isRtl)).toEqual(['ar']);
});

describe.each(Object.keys(others))('%s', code => {
  const text = flatten(others[code]);

  it('has every English text, none empty, and only the plural forms the language needs on top', () => {
    const missing = Object.keys(english).filter(key => !(key in text));
    expect(missing).toEqual([]);
    const allowed = new Set(Object.keys(english).filter(key => key.endsWith('_other')).flatMap(key => EXTRA_PLURALS[code].map(form => key.replace(/_other$/, `_${form}`))));
    const extra = Object.keys(text).filter(key => !(key in english) && !allowed.has(key));
    expect(extra).toEqual([]);
    for (const key of allowed) expect([key, key in text]).toEqual([key, true]);
    for (const [key, value] of Object.entries(text)) expect([key, value.trim().length > 0]).toEqual([key, true]);
  });

  it('keeps the same {{placeholders}} as English', () => {
    for (const key of Object.keys(text)) {
      const source = english[key] ?? english[key.replace(/_(zero|two|few|many)$/, '_other')];
      expect([key, holes(text[key])]).toEqual([key, holes(source)]);
    }
  });
});

it('uses only text keys that exist', () => {
  const root = join(__dirname, '..', 'src');
  const missing: string[] = [];
  for (const file of sources(root)) {
    const code = readFileSync(file, 'utf8');
    for (const match of code.matchAll(/\bt\(\s*'([a-zA-Z0-9_.]+)'/g)) {
      const key = match[1];
      const plural = `${key}_one` in english && `${key}_other` in english;
      if (!(key in english) && !plural) missing.push(`${file}: ${key}`);
    }
  }
  expect(missing).toEqual([]);
});

it('picks the first supported language, else English', () => {
  expect(pickLanguage([null, 'fr-CI', 'en'])).toBe('fr');
  expect(pickLanguage(['pt_BR', 'en'])).toBe('pt');
  expect(pickLanguage(['sw-KE'])).toBe('sw');
  expect(pickLanguage(['de', 'zh'])).toBe('en');
});
