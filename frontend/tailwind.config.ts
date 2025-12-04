import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ["'Space Grotesk'", "system-ui", "sans-serif"],
        body: ["'Inter'", "system-ui", "sans-serif"]
      },
      colors: {
        ink: {
          50: "#f7f7ff",
          100: "#eef0ff",
          500: "#4b5bc7",
          700: "#2c3786",
          900: "#161a3b"
        },
        accent: {
          100: "#e6f5ff",
          300: "#99ddff",
          500: "#00b0ff",
          700: "#0077b6"
        }
      },
      boxShadow: {
        card: "0 20px 60px -25px rgba(0,0,0,0.35)",
      }
    },
  },
  plugins: [],
};

export default config;
