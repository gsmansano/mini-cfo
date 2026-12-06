import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/design-system/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'page': 'rgb(var(--c-page) / <alpha-value>)',
        'panel': 'rgb(var(--c-panel) / <alpha-value>)',
        'card': 'rgb(var(--c-card) / <alpha-value>)',
        'hover': 'rgb(var(--c-hover) / <alpha-value>)',
        'line': 'rgb(var(--c-line) / <alpha-value>)',
        'control': 'rgb(var(--c-control) / <alpha-value>)',
        'ink': 'rgb(var(--c-ink) / <alpha-value>)',
        'muted': 'rgb(var(--c-muted) / <alpha-value>)',
        'primary': 'rgb(var(--c-primary) / <alpha-value>)',
        'on-primary': 'rgb(var(--c-on-primary) / <alpha-value>)',
        'accent': 'rgb(var(--c-accent) / <alpha-value>)',
        'selected': 'rgb(var(--c-selected) / <alpha-value>)',
        'on-selected': 'rgb(var(--c-on-selected) / <alpha-value>)',
        'inflow': 'rgb(var(--c-inflow) / <alpha-value>)',
        'outflow': 'rgb(var(--c-outflow) / <alpha-value>)',
        'side': 'rgb(var(--c-side) / <alpha-value>)',
        'side-ink': 'rgb(var(--c-side-ink) / <alpha-value>)',
        'side-muted': 'rgb(var(--c-side-muted) / <alpha-value>)',
        'side-active': 'rgb(var(--c-side-active) / <alpha-value>)',
        'side-line': 'rgb(var(--c-side-line) / <alpha-value>)',
      },
    },
  },
  plugins: [],
};

export default config;
