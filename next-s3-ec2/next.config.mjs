/** @type {import("next").NextConfig} */

const nextConfig = {
  agentRules: false,
  experimental: {
    agentUpgrade: false
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css"
      }
    }
  }
};

export default nextConfig;