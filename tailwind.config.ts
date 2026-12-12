import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
      },
      colors: {
        page: "var(--br-bg)",
        surface: "var(--br-surface)",
        "surface-secondary": "var(--br-surface-secondary)",
        "surface-elevated": "var(--br-surface-elevated)",
        "input-bg": "var(--br-input-bg)",
        primary: "var(--br-primary)",
        "primary-hover": "var(--br-primary-hover)",
        "primary-fg": "var(--br-primary-fg)",
        "text-main": "var(--br-text)",
        "text-muted": "var(--br-text-muted)",
        border: "var(--br-border)",
        status: {
          confirmed: "var(--br-confirmed-text)",
          "confirmed-bg": "var(--br-confirmed-bg)",
          "confirmed-tint": "var(--br-confirmed-tint)",
          "confirmed-border": "var(--br-confirmed-border)",
          unclear: "var(--br-unclear-text)",
          "unclear-bg": "var(--br-unclear-bg)",
          "unclear-tint": "var(--br-unclear-tint)",
          "unclear-border": "var(--br-unclear-border)",
          missing: "var(--br-missing-text)",
          "missing-bg": "var(--br-missing-bg)",
          "missing-tint": "var(--br-missing-tint)",
          "missing-border": "var(--br-missing-border)",
        },
      },
      boxShadow: {
        card: "var(--br-card-shadow)",
      },
      borderRadius: {
        card: "8px",
        badge: "999px",
      },
    },
  },
  plugins: [],
};

export default config;
