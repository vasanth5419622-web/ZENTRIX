/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#11130f',
        paper: '#f5f4ef',
        lime: '#d8ff3e',
        muted: '#777a70',
      },
      fontFamily: {
        display: ['Arial Narrow', 'Impact', 'sans-serif'],
        sans: ['Inter', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
