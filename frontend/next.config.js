/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    if (process.env.NODE_ENV !== "production") {
      return [
        {
          source: '/api/:path*',
          destination: 'http://localhost:3001/api/:path*',
        },
        {
          source: '/auth/:path*',
          destination: 'http://localhost:3001/auth/:path*',
        },
      ];
    }
    return [];
  },
};

module.exports = nextConfig;
