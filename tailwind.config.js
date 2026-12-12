/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Astryx', "'Bricolage Grotesque'", 'sans-serif'],
        body: ["'Inter'", "'Google Sans'", '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ["'JetBrains Mono'", 'monospace'],
        space: ["'Space Grotesk'", 'sans-serif'],
      },
    },
  },
  plugins: [],
};
