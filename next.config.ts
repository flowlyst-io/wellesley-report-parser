import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next writes agent files (AGENTS.md, a block in CLAUDE.md) on dev/build; this repo's CLAUDE.md is hand-kept.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
