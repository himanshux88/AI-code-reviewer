import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // This app lives in frontend/ and has its own lockfile. The parent
  // package-lock.json belongs to the API server, so Turbopack should
  // treat this directory as the workspace root.
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
