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
