/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { en } from '../src/i18n/en';
import { fr } from '../src/i18n/fr';
import { pickLanguage } from '../src/i18n';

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
const french = flatten(fr as unknown as Tree);

it('has every screen text in English and French, none empty', () => {
  expect(Object.keys(french).sort()).toEqual(Object.keys(english).sort());
  for (const [key, value] of [...Object.entries(english), ...Object.entries(french)]) {
    expect([key, value.trim().length > 0]).toEqual([key, true]);
  }
});

it('keeps the same {{placeholders}} in both languages', () => {
  const holes = (text: string) => (text.match(/{{\w+}}/g) ?? []).sort();
  for (const key of Object.keys(english)) expect([key, holes(french[key])]).toEqual([key, holes(english[key])]);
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
  expect(pickLanguage(['sw', 'ar'])).toBe('en');
});
