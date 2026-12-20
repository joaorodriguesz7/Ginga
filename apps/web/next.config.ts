import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@ginga/contracts", "@ginga/domain"],
  poweredByHeader: false,
};

export default nextConfig;
