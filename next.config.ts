import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  serverExternalPackages: ["unpdf", "mammoth", "xlsx"],
  experimental: {
    serverActions: {
      // Hosted functions reject bodies over 4.5 MB, so keep the limit under that.
      bodySizeLimit: "4mb",
    },
  },
  turbopack: {
    root: process.cwd(),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
