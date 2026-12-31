import { withSentryConfig } from "@sentry/nextjs/config";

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

export default withSentryConfig(nextConfig, {
  org: "xyfora",
  project: "next-sentry-ec2",
  silent: !process.env.CI,
  widenClientFileUpload: true,
  webpack: {
    automaticVercelMonitors: true,
    treeshake: {
      removeDebugLogging: true
    }
  }
});