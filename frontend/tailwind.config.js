/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // BookPilot design-system palette.
        ink: '#1F2A3C', // Ink Navy — text + primary actions
        cream: '#F6F0E4', // Paper Cream — canvas
        sage: '#82917E', // Quiet Sage — cover accent
        clay: '#B97E70', // Clay Rose — cover accent
        amber: {
          50: '#fdf3e3',
          100: '#f9e3c2',
          500: '#E08A2C', // Warm Amber — playback, progress, selected
          600: '#E08A2C',
          700: '#c3761f',
        },
      },
      fontFamily: {
        // Fraunces for expressive headings, DM Sans for the interface.
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
