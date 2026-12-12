/** @type {import('tailwindcss').Config} */
// Horus Library design tokens: "The Temple of Knowledge".
// Gold is reserved for illumination: importance, discovery, established knowledge.
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        temple: {
          obsidian: '#08060D',   // primary background
          black: '#0C0812',      // deep temple black
          midnight: '#130B20',   // royal midnight violet
          surface: '#1B1029',    // elevated surfaces
          line: 'rgba(230,201,121,0.14)',
          lineStrong: 'rgba(230,201,121,0.32)',
        },
        gold: {
          ancient: '#C69B42',
          divine: '#E6C979',
          bronze: '#80602D',
          light: '#F4DFA4',
        },
        ink: {
          DEFAULT: '#E9E1CF',    // body text on dark
          soft: '#B9AE97',
          faint: '#7E735F',
        },
        knowledge: { violet: '#9874D1', lavender: '#B99AE8' },
        epistemic: {
          verified: '#E6C979',
          inferred: '#9874D1',
          hypothesis: '#D89A42',
          speculation: '#D66C70',
          user: '#75CBA4',
        },
        // Legacy palette kept so untouched components keep rendering
        egypt: {
          black: '#0a0806', void: '#0d0a10', deep: '#10071e', purple: '#160b2c', panel: '#130a24', card: '#1a0d33',
          border: 'rgba(212,175,55,0.2)', borderHover: 'rgba(212,175,55,0.5)', gold: '#D4AF37', goldLight: '#F0C040',
          goldDim: '#C9A84C', goldGlow: 'rgba(212,175,55,0.15)', parchment: '#E8D5A3', parchmentDim: '#B8A070',
          dim: '#7a6040', accent: '#7c3aed', accentLight: '#a855f7',
        }
      },
      fontFamily: {
        display: ['Cinzel', 'Georgia', 'serif'],
        editorial: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', '"Fira Code"', 'ui-monospace', 'monospace'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        glyph: ['"Noto Sans Egyptian Hieroglyphs"', '"Segoe UI Historic"', 'serif'],
      },
      boxShadow: {
        illumination: '0 0 0 1px rgba(230,201,121,0.25), 0 0 24px rgba(230,201,121,0.12)',
        chamber: '0 24px 60px rgba(0,0,0,0.55)',
      },
      transitionTimingFunction: {
        temple: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease',
        'rise': 'rise 0.6s cubic-bezier(0.22, 0.61, 0.36, 1)',
        'chamber': 'chamberIn 0.7s cubic-bezier(0.22, 0.61, 0.36, 1)',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        rise: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        chamberIn: {
          '0%': { opacity: '0', filter: 'brightness(1.6) blur(3px)', transform: 'scale(1.01)' },
          '100%': { opacity: '1', filter: 'none', transform: 'scale(1)' },
        },
      }
    },
  },
  plugins: [],
}
