/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        'alert-critical': '#dc2626',
        'alert-high': '#ea580c',
        'alert-medium': '#ca8a04',
        'alert-low': '#16a34a',
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
    },
  },
  plugins: [],
}
