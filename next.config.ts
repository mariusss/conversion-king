import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  outputFileTracingExcludes: {
    "*": [
      "public/generated/B*/**/*",
      "public/generated/edits/**/*",
      "public/generated/global/*.png",
      "public/generated/global/*.jpg",
      "public/generated/global/*.jpeg",
      "public/generated/global/*.webp",
      "public/generated/global/*.json",
    ],
  },
};

export default nextConfig;
