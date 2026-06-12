// tailwind.config.ts

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          900: "#0F2040",
          700: "#1E3A5F",
          500: "#2D5896",
          100: "#D6E4F7",
        },
        amber: { 500: "#F59E0B" },
        emerald: { 500: "#10B981" },
        rose: { 500: "#EF4444", 100: "#FEE2E2" },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Syne", "sans-serif"],
        mono: ["DM Mono", "Fira Code", "monospace"],
      },
    },
  },
  plugins: [],
} 

