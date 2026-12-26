import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        primary: {
          DEFAULT: "#142B3B",
          50: "#EEF2F5",
          100: "#D5E0E8",
          500: "#1D3E54",
          600: "#142B3B",
          700: "#0F212E",
          800: "#0A1720",
        },
        secondary: {
          DEFAULT: "#247BA0",
          50: "#EDF6FA",
          100: "#D3E9F3",
          500: "#247BA0",
          600: "#1D6584",
          700: "#164F68",
        },
        accent: {
          DEFAULT: "#4C9A78",
          50: "#EFF7F3",
          100: "#D6ECE1",
          500: "#4C9A78",
          600: "#3C7D61",
          700: "#2F634C",
        },
        canvas: "#F8F7F2",
        ink: "#172B3A",
        muted: "#718096",
        // Legacy aliases mapped cleanly onto the unified design system
        brand: {
          50: "#EDF6FA",
          100: "#D3E9F3",
          500: "#247BA0",
          600: "#1D6584",
          700: "#142B3B",
        },
      },
      opacity: {
        "6": "0.06",
        "8": "0.08",
        "12": "0.12",
      },
      boxShadow: {
        soft: "0 8px 24px -6px rgba(20, 43, 59, 0.10), 0 2px 6px -1px rgba(20, 43, 59, 0.04)",
        card: "0 2px 12px -2px rgba(20, 43, 59, 0.06), 0 1px 3px rgba(20, 43, 59, 0.04)",
        elevated: "0 18px 40px -12px rgba(20, 43, 59, 0.16), 0 4px 12px rgba(20, 43, 59, 0.06)",
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.25rem",
      },
    },
  },
  plugins: [],
};

export default config;
