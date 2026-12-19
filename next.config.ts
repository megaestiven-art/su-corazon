import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next sirve el manifiesto en /manifest.webmanifest; también lo damos en /manifest.json.
  async rewrites() {
    return [{ source: "/manifest.json", destination: "/manifest.webmanifest" }];
  },
};

export default nextConfig;
