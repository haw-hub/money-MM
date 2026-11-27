import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.MONEY_MM_E2E_BUILD === "1" ? ".next-e2e" : ".next",
  /* config options here */
  // Private account pages are rendered per request; no shared session cache.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
