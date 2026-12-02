/** @type {import('next').NextConfig} */
const nextConfig = {
  agentRules: false,
  reactCompiler: true,
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  async redirects() {
    return [
      {
        source: "/dashboard",
        destination: "/dashboard/triple-elimination",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
