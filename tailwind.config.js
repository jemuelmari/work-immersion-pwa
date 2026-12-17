/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: '#0F5E54', 50: '#EAF4F1', 100: '#D3E9E3', 200: '#A8D3C8', 500: '#1A7A6D', 600: '#0F5E54', 700: '#0B4A42', 800: '#083832' },
        ink: { DEFAULT: '#1A1F29', soft: '#4A5260', mute: '#7B8390' },
        paper: '#F5F4EF',
        line: '#E4E2DA',
        amber: { 50: '#FFF7E6', 100: '#FDEBC4', 500: '#D98A0B', 700: '#9A5F05' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      boxShadow: { card: '0 1px 2px rgba(26,31,41,.06), 0 1px 1px rgba(26,31,41,.04)', lift: '0 10px 30px -10px rgba(26,31,41,.25)' },
    },
  },
  plugins: [],
}
