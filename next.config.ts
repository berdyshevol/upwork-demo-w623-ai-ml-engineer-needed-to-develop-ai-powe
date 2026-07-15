import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This prototype sits inside a workspace that has its own lockfile above it. Pin the
  // root explicitly so Turbopack traces from here rather than the parent directory.
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
  outputFileTracingExcludes: {
    "*": ["./stub/**", "./tests/**"],
  },
};

export default nextConfig;
