/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async redirects() {
    return [
      { source: "/preview", destination: "/", permanent: false },
      { source: "/preview/client", destination: "/client", permanent: false },
      { source: "/preview/client/:path*", destination: "/client/:path*", permanent: false },
      { source: "/preview/admin", destination: "/admin", permanent: false },
      { source: "/preview/admin/:path*", destination: "/admin/:path*", permanent: false }
    ];
  }
};

export default nextConfig;
