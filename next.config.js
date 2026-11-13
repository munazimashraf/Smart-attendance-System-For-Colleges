/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: false,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
      },
    ],
  },
  serverExternalPackages: ['@prisma/client'],

  // Enterprise Security Headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          // Force HTTPS everywhere
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          // Block clickjacking & iframe framing
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          // Prevent MIME-sniffing
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          // Prevent referral token leaks
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          // Prevent XSS reflection
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          // Restrict dangerous browser device permissions
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()',
          },
          // Content Security Policy
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https:; frame-ancestors 'none';",
          },
        ],
      },
    ];
  },

  async redirects() {
    return [
      { source: '/admin/manage-users', destination: '/hod/manage-users', permanent: false },
      { source: '/admin/users', destination: '/hod/manage-users', permanent: false },
      { source: '/admin', destination: '/dashboard', permanent: false },
      { source: '/admin/courses', destination: '/hod/courses', permanent: false },
      { source: '/admin/timetable', destination: '/timetable', permanent: false },
      { source: '/student/leave', destination: '/questions', permanent: false },
      { source: '/teacher/leaves', destination: '/questions', permanent: false },
    ];
  },

  webpack: (config, { isServer }) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      path: false,
      crypto: false,
    };
    return config;
  },
};

module.exports = nextConfig;
