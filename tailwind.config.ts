import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Inter", "sans-serif"],
        serif: ["ui-serif", "Georgia", "serif"],
      },
      colors: {
        ink: {
          900: "#0b0b0d",
          700: "#1f1f23",
          500: "#3a3a40",
          300: "#a1a1aa",
          100: "#e6e6e8",
        },
        cream: "#f6f3ee",
        gold: "#b08948",
      },
    },
  },
  plugins: [],
};

export default config;
