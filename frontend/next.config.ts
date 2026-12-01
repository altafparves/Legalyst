import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev-only "N" badge sits on top of the bottom nav; hide it.
  devIndicators: false,
  // Self-contained server bundle for the Docker image (frontend/Dockerfile).
  output: "standalone",
};

export default nextConfig;
