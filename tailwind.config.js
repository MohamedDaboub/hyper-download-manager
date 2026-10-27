/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#0B0F17',
        surface: {
          DEFAULT: '#111827',
          card: 'rgba(17, 24, 39, 0.75)',
          hover: 'rgba(31, 41, 55, 0.75)',
          border: 'rgba(255, 255, 255, 0.08)',
          active: 'rgba(55, 65, 81, 0.5)'
        },
        cyber: {
          cyan: '#22d3ee',
          blue: '#3b82f6',
          purple: '#a855f7',
          pink: '#ec4899',
          green: '#10b981',
          amber: '#f59e0b',
          red: '#ef4444'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
      },
      boxShadow: {
        'glow-cyan': '0 0 20px -3px rgba(34, 211, 238, 0.25)',
        'glow-purple': '0 0 20px -3px rgba(168, 85, 247, 0.25)',
        'glow-accent': '0 0 25px -4px rgba(147, 51, 234, 0.35)',
      }
    },
  },
  plugins: [],
}
