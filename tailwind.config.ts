import type { Config } from "tailwindcss";

const config: Config = {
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
        brand: {
          primary: "#0F766E",
          "primary-hover": "#115E59",
          page: "#F0FDFA",
          text: "#134E4A",
          muted: "#475569",
          border: "#D3E4E1",
        },
        status: {
          confirmed: "#15803D",
          "confirmed-bg": "#DCFCE7",
          unclear: "#92400E",
          "unclear-bg": "#FEF3C7",
          missing: "#B91C1C",
          "missing-bg": "#FEE2E2",
        },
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
