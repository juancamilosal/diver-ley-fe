import type { NextConfig } from "next";

// El reenvío de /api a la API en Go está en src/proxy.ts: allí API_URL se
// lee al correr y no queda fija en el build.

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  output: "standalone",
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
