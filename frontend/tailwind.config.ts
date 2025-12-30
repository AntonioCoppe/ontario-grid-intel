import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Fuel type colors
        nuclear: '#8B5CF6',
        hydro: '#06B6D4',
        wind: '#22C55E',
        solar: '#FBBF24',
        gas: '#EF4444',
        biofuel: '#84CC16',
        // Alert colors
        'alert-low': '#22C55E',
        'alert-medium': '#FBBF24',
        'alert-high': '#F97316',
        'alert-critical': '#EF4444',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'flow-right': 'flowRight 2s linear infinite',
        'flow-left': 'flowLeft 2s linear infinite',
      },
      keyframes: {
        flowRight: {
          '0%': { strokeDashoffset: '20' },
          '100%': { strokeDashoffset: '0' },
        },
        flowLeft: {
          '0%': { strokeDashoffset: '0' },
          '100%': { strokeDashoffset: '20' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
