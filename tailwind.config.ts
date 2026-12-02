import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#18251F",
        muted: "#68766F",
        canvas: "#F4F6F3",
        line: "#E3E9E4",
        forest: "#1F4938",
        sage: "#E9F0EB",
        gold: "#B69A62"
      },
      boxShadow: {
        soft: "0 12px 36px rgba(25, 45, 34, 0.06)"
      }
    }
  },
  plugins: []
};

export default config;
