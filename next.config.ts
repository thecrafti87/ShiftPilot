import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow network access from local IP for testing
  allowedDevOrigins: ["http://192.168.2.115:4100"],
};

export default nextConfig;
