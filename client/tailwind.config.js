export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { navy: { 950: '#0a0e27', 900: '#0f1535', 800: '#171f4a', 700: '#222b5e' }, brand: { 400: '#a78bfa', 500: '#8b5cf6', 600: '#7c3aed' }, accent: { 400: '#22d3ee', 500: '#06b6d4' } },
      keyframes: { fadeUp: { '0%': { opacity: 0, transform: 'translateY(12px)' }, '100%': { opacity: 1, transform: 'none' } } },
      animation: { fadeUp: 'fadeUp .5s ease-out both' },
    },
  },
  plugins: [],
};
