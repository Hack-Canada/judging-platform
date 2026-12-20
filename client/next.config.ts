import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the Next.js "N" badge from covering footer actions when zoomed.
  devIndicators: false,
  // Pin the workspace root to this app so a stray lockfile in a parent
  // directory isn't picked up as the root.
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
