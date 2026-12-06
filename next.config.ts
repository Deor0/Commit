import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Don't have `next dev` write a managed AGENTS.md into the repo.
  agentRules: false,
  experimental: {
    serverActions: {
      // Entries can carry one photo (at most 3 MB, see lib/server/photos.ts) plus text.
      bodySizeLimit: "4mb",
    },
  },
};

export default nextConfig;
