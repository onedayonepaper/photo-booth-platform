/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  images: {
    domains: ['localhost', 'storage.example.com'],
  },
};

module.exports = nextConfig;
