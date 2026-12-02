/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        slate: {
          50: "#FFFFFF",
          100: "#F4F4F6",
          200: "#E4E4EA",
          300: "#D0D0DA",
          400: "#9A9AA8",
          500: "#6F6F7E",
          600: "#3A3A48",
          700: "#242430",
          800: "#15151E",
          900: "#0D0D13",
          950: "#06060A",
        },
        primary: {
          DEFAULT: "#7C3AED",
          light: "#A78BFA",
          dark: "#5B21B6",
        },
        bolt: {
          DEFAULT: "#FBBF24",
          dark: "#F59E0B",
        },
      },
    },
  },
  plugins: [],
};

