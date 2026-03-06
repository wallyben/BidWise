/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          50: "#EEF2FF",
          100: "#E0E7FF",
          500: "#1E3A5F",
          600: "#172E4E",
          700: "#0F1E35",
          DEFAULT: "#1E3A5F",
        },
        accent: {
          DEFAULT: "#2E86DE",
          hover: "#1A6DB8",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
