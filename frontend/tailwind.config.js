/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ink / cream / surface are CSS-variable backed so they flip in dark mode.
        ink: 'rgb(var(--ink) / <alpha-value>)',
        cream: 'rgb(var(--cream) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        // Accents stay constant across themes.
        sage: '#82917E',
        clay: '#B97E70',
        amber: {
          50: '#fdf3e3',
          100: '#f9e3c2',
          500: '#E08A2C',
          600: '#E08A2C',
          700: '#c3761f',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};