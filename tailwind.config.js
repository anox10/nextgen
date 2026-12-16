/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./frontend/index.html",
    "./frontend/src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: '#FAF6F0',
        'slate-dark': '#23272F',
        'slate-panel': '#2E323B',
        terracotta: '#C25938',
        'terracotta-light': '#E8A48F',
        sage: '#81B29A',
        'sage-light': '#D4E4E1',
        lavender: '#B497BD',
        'lavender-light': '#EFE9F2',
        ink: '#1B1B1B',
        soft: '#5C5C5C',
        stone: '#E4DCD1',
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        xl: '12px',
        '2xl': '16px',
      },
    },
  },
  plugins: [],
}
