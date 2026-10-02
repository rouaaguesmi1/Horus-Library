/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        egypt: {
          black: '#0a0806',
          void: '#0d0a10',
          deep: '#10071e',
          purple: '#160b2c',
          panel: '#130a24',
          card: '#1a0d33',
          border: 'rgba(212,175,55,0.2)',
          borderHover: 'rgba(212,175,55,0.5)',
          gold: '#D4AF37',
          goldLight: '#F0C040',
          goldDim: '#C9A84C',
          goldGlow: 'rgba(212,175,55,0.15)',
          parchment: '#E8D5A3',
          parchmentDim: '#B8A070',
          dim: '#7a6040',
          accent: '#7c3aed',
          accentLight: '#a855f7',
        }
      },
      fontFamily: {
        display: ['Cinzel', 'Georgia', 'serif'],
        serif: ['Crimson Text', 'Georgia', 'serif'],
        mono: ['Fira Code', 'JetBrains Mono', 'ui-monospace', 'monospace'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif']
      },
      animation: {
        'gold-pulse': 'goldPulse 3s ease-in-out infinite',
        'shimmer': 'shimmer 2s linear infinite',
        'fade-in': 'fadeIn 0.4s ease',
        'rise': 'rise 0.5s ease',
      },
      keyframes: {
        goldPulse: {
          '0%, 100%': { opacity: '0.7' },
          '50%': { opacity: '1' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        rise: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        }
      }
    },
  },
  plugins: [],
}
