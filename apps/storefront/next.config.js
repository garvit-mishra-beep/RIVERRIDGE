/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ['lucide-react', '@riverridge/design-system', '@riverridge/utilities'],
  },
  // Ensure Next.js can transpile local workspace packages
  transpilePackages: [
    '@riverridge/design-system',
    '@riverridge/shared-types',
    '@riverridge/validation',
    '@riverridge/utilities',
    '@riverridge/configuration',
  ],
};

module.exports = nextConfig;
