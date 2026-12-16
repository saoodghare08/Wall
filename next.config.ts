import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ['10.10.51.123'],
  experimental: {
    // Cache prefetched & visited dynamic routes in the Client Router Cache so
    // switching between Home, Transactions, Accounts, Stats, and Settings is instant.
    // Mutations call router.refresh(), which explicitly invalidates this cache.
    staleTimes: {
      dynamic: 60,
      static: 300,
    },
  },
};

export default nextConfig;
