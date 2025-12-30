import type { Config } from 'tailwindcss';

/**
 * HP-HMI "Dark Cockpit" Tailwind Configuration
 * Based on ISA-101 High-Performance Human-Machine Interface standards
 *
 * Design Philosophy:
 * - Neutral backgrounds dominate; color = anomaly signal
 * - High contrast for data readability
 * - Semantic colors reserved for alerts only
 */
const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      // HP-HMI Semantic Color Palette
      colors: {
        // === BACKGROUNDS (Dark Cockpit) ===
        'cockpit': {
          'bg': '#020617',        // Slate-950 - Primary background
          'surface': '#0f172a',   // Slate-900 - Card surfaces
          'elevated': '#1e293b',  // Slate-800 - Elevated surfaces
          'border': '#334155',    // Slate-700 - Subtle borders
        },

        // === TEXT HIERARCHY ===
        'hmi': {
          'primary': '#f1f5f9',   // Slate-100 - Primary text
          'secondary': '#94a3b8', // Slate-400 - Labels, units
          'muted': '#64748b',     // Slate-500 - Deemphasized
          'disabled': '#475569',  // Slate-600 - Disabled state
        },

        // === STATUS COLORS (ISA-101 Semantic) ===
        'status': {
          'normal': '#64748b',    // Slate-500 - Running/Active (LOW contrast)
          'live': '#06b6d4',      // Cyan-500 - Real-time data accent
          'info': '#3b82f6',      // Blue-500 - Informational
        },

        // === ALERT COLORS (High Salience - Use Sparingly) ===
        'alert': {
          'critical': '#ef4444', // Red-500 - Limit breach, equipment trip
          'warning': '#f59e0b',  // Amber-500 - Approaching limits
          'caution': '#eab308',  // Yellow-500 - Pre-alarm
          'success': '#22c55e',  // Green-500 - Confirmation only
        },

        // === FUEL TYPE COLORS (Muted Pastels - Categorical) ===
        'fuel': {
          'nuclear': '#a78bfa',  // Muted Purple (Violet-400)
          'hydro': '#22d3ee',    // Muted Cyan (Cyan-400)
          'wind': '#34d399',     // Muted Emerald (Emerald-400)
          'solar': '#fbbf24',    // Muted Amber (Amber-400)
          'gas': '#fb923c',      // Muted Orange (Orange-400)
          'biofuel': '#a3e635',  // Muted Lime (Lime-400)
        },

        // === MARKET DATA (LMP Diverging Scale) ===
        'lmp': {
          'surplus': '#3b82f6',  // Blue - Negative pricing (excess)
          'neutral': '#64748b',  // Gray - System price
          'scarcity': '#ef4444', // Red - High pricing (congestion)
        },

        // === FLOW DIRECTION ===
        'flow': {
          'export': '#22d3ee',   // Cyan - Power leaving Ontario
          'import': '#f97316',   // Orange - Power entering Ontario
          'congested': '#ef4444', // Red - Near capacity limit
        },

        // Legacy mappings for backward compatibility
        nuclear: '#a78bfa',
        hydro: '#22d3ee',
        wind: '#34d399',
        solar: '#fbbf24',
        gas: '#fb923c',
        biofuel: '#a3e635',
        'alert-low': '#22c55e',
        'alert-medium': '#f59e0b',
        'alert-high': '#f97316',
        'alert-critical': '#ef4444',
      },

      // === TYPOGRAPHY (Data-Optimized) ===
      fontFamily: {
        'sans': ['Inter', 'system-ui', 'sans-serif'],
        'mono': ['JetBrains Mono', 'Roboto Mono', 'Fira Code', 'monospace'],
        'data': ['JetBrains Mono', 'Roboto Mono', 'monospace'], // Tabular figures
      },

      fontSize: {
        'kpi': ['2.5rem', { lineHeight: '1', fontWeight: '700' }],
        'kpi-sm': ['1.75rem', { lineHeight: '1', fontWeight: '600' }],
        'data-lg': ['1.25rem', { lineHeight: '1.2', fontWeight: '500' }],
        'data': ['0.875rem', { lineHeight: '1.2', fontWeight: '500' }],
        'label': ['0.75rem', { lineHeight: '1.4', fontWeight: '500' }],
      },

      // === SPACING (8px Grid System) ===
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },

      // === ANIMATIONS (HP-HMI Alert States) ===
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'pulse-critical': 'pulse-critical 1s ease-in-out infinite',
        'pulse-warning': 'pulse-warning 2s ease-in-out infinite',
        'flow-right': 'flowRight 2s linear infinite',
        'flow-left': 'flowLeft 2s linear infinite',
        'sparkline': 'sparkline 0.5s ease-out forwards',
        'gauge-fill': 'gaugeFill 1s ease-out forwards',
        'fade-in': 'fadeIn 0.3s ease-out forwards',
        'slide-up': 'slideUp 0.3s ease-out forwards',
        'glow': 'glow 2s ease-in-out infinite',
      },

      keyframes: {
        'pulse-critical': {
          '0%, 100%': {
            opacity: '1',
            boxShadow: '0 0 0 0 rgba(239, 68, 68, 0.7)',
          },
          '50%': {
            opacity: '0.8',
            boxShadow: '0 0 20px 10px rgba(239, 68, 68, 0.3)',
          },
        },
        'pulse-warning': {
          '0%, 100%': {
            opacity: '1',
            boxShadow: '0 0 0 0 rgba(245, 158, 11, 0.5)',
          },
          '50%': {
            opacity: '0.9',
            boxShadow: '0 0 15px 5px rgba(245, 158, 11, 0.2)',
          },
        },
        flowRight: {
          '0%': { strokeDashoffset: '20' },
          '100%': { strokeDashoffset: '0' },
        },
        flowLeft: {
          '0%': { strokeDashoffset: '0' },
          '100%': { strokeDashoffset: '20' },
        },
        sparkline: {
          '0%': { opacity: '0', transform: 'scaleX(0)' },
          '100%': { opacity: '1', transform: 'scaleX(1)' },
        },
        gaugeFill: {
          '0%': { strokeDashoffset: '283' },
          '100%': { strokeDashoffset: 'var(--gauge-offset, 0)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        glow: {
          '0%, 100%': { boxShadow: '0 0 5px currentColor' },
          '50%': { boxShadow: '0 0 20px currentColor, 0 0 30px currentColor' },
        },
      },

      // === BOX SHADOWS (Depth) ===
      boxShadow: {
        'cockpit': '0 4px 6px -1px rgba(0, 0, 0, 0.5), 0 2px 4px -1px rgba(0, 0, 0, 0.3)',
        'cockpit-lg': '0 10px 15px -3px rgba(0, 0, 0, 0.5), 0 4px 6px -2px rgba(0, 0, 0, 0.3)',
        'glow-critical': '0 0 20px rgba(239, 68, 68, 0.5)',
        'glow-warning': '0 0 15px rgba(245, 158, 11, 0.4)',
        'glow-live': '0 0 10px rgba(6, 182, 212, 0.3)',
      },

      // === BORDER RADIUS ===
      borderRadius: {
        'cockpit': '0.5rem',
      },

      // === Z-INDEX (Layer Management) ===
      zIndex: {
        'sidebar': '40',
        'header': '50',
        'modal': '60',
        'alert': '70',
        'tooltip': '80',
      },

      // === GRID (Dashboard Layouts) ===
      gridTemplateColumns: {
        'dashboard': 'repeat(auto-fit, minmax(280px, 1fr))',
        'kpi': 'repeat(auto-fit, minmax(200px, 1fr))',
        'sidebar': '280px 1fr',
        'sidebar-collapsed': '64px 1fr',
      },
    },
  },
  plugins: [],
};

export default config;
