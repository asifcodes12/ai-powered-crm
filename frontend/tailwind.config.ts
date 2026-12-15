import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#fff7ed",
          100: "#ffedd5",
          200: "#fed7aa",
          300: "#fdba74",
          400: "#fb923c",
          500: "#f97316",
          600: "#ea580c",
          700: "#c2410c",
          800: "#9a3412",
          900: "#7c2d12",
        },
        ink: "#171412",
        canvas: "#f4f1ed",
      },
      fontFamily: { sans: ["Inter", "ui-sans-system", "system-ui", "Arial", "sans-serif"] },
      boxShadow: {
        card: "0 1px 2px rgba(60, 35, 15, 0.04), 0 12px 32px rgba(60, 35, 15, 0.06)",
        lift: "0 2px 4px rgba(60, 35, 15, 0.05), 0 18px 42px rgba(60, 35, 15, 0.10)",
      },
    },
  },
  plugins: [],
};
export default config;
