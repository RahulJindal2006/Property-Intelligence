import type { NextConfig } from "next";

// Where the FastAPI service lives. The browser only ever talks to this app; requests under /api are passed on.
const backend = (process.env.BACKEND_URL ?? "http://localhost:8000").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backend}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
