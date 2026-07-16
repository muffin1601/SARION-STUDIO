import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "#05070d",
        surface: "rgba(255,255,255,0.05)",
        surfaceStrong: "rgba(255,255,255,0.09)",
        border: "rgba(255,255,255,0.10)",
        primary: {
          DEFAULT: "#3EA6FF",
          foreground: "#03101c",
        },
        accent: "#00E5FF",
        muted: "rgba(255,255,255,0.55)",
        danger: "#FF5C7A",
        success: "#3CE86B",
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.5rem",
        "3xl": "2rem",
      },
      backgroundImage: {
        mesh:
          "radial-gradient(circle at 15% 10%, rgba(62,166,255,0.16), transparent 45%), radial-gradient(circle at 85% 30%, rgba(0,229,255,0.10), transparent 40%), radial-gradient(circle at 50% 100%, rgba(62,166,255,0.08), transparent 50%)",
      },
      boxShadow: {
        glass: "0 8px 32px rgba(0,0,0,0.35)",
        glow: "0 0 40px rgba(62,166,255,0.25)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Poppins", "Inter", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
