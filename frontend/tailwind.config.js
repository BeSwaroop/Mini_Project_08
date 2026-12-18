/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#071220',
          900: '#0F2537',
          800: '#173653',
          700: '#234C73',
          600: '#2F6497',
        },
        kleRed: {
          DEFAULT: '#C5221F',
          dark: '#A31916',
          light: '#DE3835',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
}

