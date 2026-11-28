import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.MONEY_MM_E2E_BUILD === "1" ? ".next-e2e" : ".next",
  async headers(){return [{source:'/:path*',headers:[{key:'X-Frame-Options',value:'DENY'},{key:'X-Content-Type-Options',value:'nosniff'},{key:'Referrer-Policy',value:'same-origin'}]}];},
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
