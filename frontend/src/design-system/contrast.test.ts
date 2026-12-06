import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

type Rgb = [number, number, number];
type Theme = Record<string, Rgb>;

const css = readFileSync(join(__dirname, '..', 'app', 'globals.css'), 'utf8');

function readTheme(selector: string): Theme {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf('}', start));
  const theme: Theme = {};
  for (const match of block.matchAll(/--c-([a-z-]+):\s*(\d+)\s+(\d+)\s+(\d+);/g)) {
    theme[match[1]] = [Number(match[2]), Number(match[3]), Number(match[4])];
  }
  return theme;
}

function luminance([r, g, b]: Rgb): number {
  const [lr, lg, lb] = [r, g, b].map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function contrast(a: Rgb, b: Rgb): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const TEXT_PAIRS: [string, string][] = [
  ...['ink', 'muted', 'inflow', 'outflow'].flatMap((fg) =>
    ['page', 'panel', 'card', 'hover'].map((bg): [string, string] => [fg, bg]),
  ),
  ['on-primary', 'primary'],
  ['on-selected', 'selected'],
  ['side-ink', 'side'],
  ['side-ink', 'side-active'],
  ['side-muted', 'side'],
  ['side-muted', 'side-active'],
];

const CONTROL_PAIRS: [string, string][] = ['page', 'panel', 'card'].map((bg) => ['control', bg]);

const THEMES = { light: readTheme(':root'), dark: readTheme('.dark') };

describe('colour roles', () => {
  it('defines the same roles in both themes', () => {
    expect(Object.keys(THEMES.light).length).toBeGreaterThan(0);
    expect(Object.keys(THEMES.dark).sort()).toEqual(Object.keys(THEMES.light).sort());
  });

  for (const [name, theme] of Object.entries(THEMES)) {
    it.each(TEXT_PAIRS)(`${name}: %s text on %s reaches 4.5:1`, (fg, bg) => {
      expect(contrast(theme[fg], theme[bg])).toBeGreaterThanOrEqual(4.5);
    });

    it.each(CONTROL_PAIRS)(`${name}: %s border on %s reaches 3:1`, (fg, bg) => {
      expect(contrast(theme[fg], theme[bg])).toBeGreaterThanOrEqual(3);
    });
  }
});
