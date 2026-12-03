/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Near-black surfaces, ordered page -> border.
        navy: {
          950: "#050506",
          900: "#0a0c0f",
          800: "#111418",
          700: "#1c2026",
          600: "#2a2f37",
        },
        // One restrained accent (champagne gold) with bronze and muted teal supporting it.
        brand: {
          blue: "#c9a45c",
          purple: "#8a6a3a",
          cyan: "#7fb0aa",
          gold: "#c9a45c",
        },
        // Neutral ramp, warmed slightly so it sits with the gold instead of beside it.
        slate: {
          100: "#f4f5f7",
          200: "#e2e5ea",
          300: "#c2c7d0",
          400: "#8e95a1",
          500: "#6b7280",
          600: "#4c515b",
          700: "#393d45",
          800: "#282b31",
          900: "#191b1f",
          950: "#0e0f12",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
}
