/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        base: '#0b0f14',
        panel: '#111823',
        panel2: '#0e141d',
        border: '#1e2a38',
        accent: '#6366f1',
        accent2: '#818cf8',
      },
    },
  },
  plugins: [],
}
