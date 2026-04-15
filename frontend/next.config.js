/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'storage.googleapis.com' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },
  env: {
    NEXT_PUBLIC_CATALOG_API_URL: process.env.NEXT_PUBLIC_CATALOG_API_URL || 'http://localhost:8082',
    NEXT_PUBLIC_INVENTORY_API_URL: process.env.NEXT_PUBLIC_INVENTORY_API_URL || 'http://localhost:8081',
    NEXT_PUBLIC_ORDER_API_URL: process.env.NEXT_PUBLIC_ORDER_API_URL || 'http://localhost:8083',
  },
};

module.exports = nextConfig;
