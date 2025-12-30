/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Tối ưu hot reload
  webpack: (config, { dev, isServer }) => {
    if (dev && !isServer) {
      // Giảm thời gian rebuild
      config.watchOptions = {
        poll: 1000,
        aggregateTimeout: 300,
      };
    }
    return config;
  },
  // Tắt cache trong development để tránh lỗi
  onDemandEntries: {
    maxInactiveAge: 25 * 1000,
    pagesBufferLength: 2,
  },
};

module.exports = nextConfig;

