/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Superficies neutras Obsidiana / Carbono (reemplaza el azul grisaceo anterior)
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
        // Acento principal de marca: Morado Electrico (basado en el nuevo logo)
        blue: {
          50: "#F5F3FF",
          100: "#EDE9FE",
          200: "#DDD6FE",
          300: "#C4B5FD",
          400: "#A78BFA",
          500: "#8B5CF6",
          600: "#7C3AED",
          700: "#6D28D9",
          800: "#5B21B6",
          900: "#2E1065",
          950: "#1B093B",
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
      spacing: {
        18: "4.5rem",
      },
      screens: {
        xs: "475px",
      },
    },
  },
  plugins: [],
};
