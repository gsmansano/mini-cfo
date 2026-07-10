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
        'brand-text-light': '#061e1e',
        'brand-bg-light': '#effbfb',
        'brand-primary-light': '#61afb3',
        'brand-secondary-light': '#a4cacc',
        'brand-accent-light': '#c39783',
        'brand-text-dark': '#e1f9f9',
        'brand-bg-dark': '#041010',
        'brand-primary-dark': '#4c9a9e',
        'brand-secondary-dark': '#33595b',
        'brand-accent-dark': '#7c503c',
      },
    },
  },
  plugins: [],
};

export default config;
