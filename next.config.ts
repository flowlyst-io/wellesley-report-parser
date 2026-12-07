import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `next dev` writes a managed block into CLAUDE.md when it starts. Not
  // `next build` — the generator lives in server/lib/start-server.js, so it
  // never runs on Vercel; this is a local-only annoyance that reappears every
  // time the dev server starts. CLAUDE.md is the project contract and changing
  // it is Tural's call, so a tool editing it unasked risks a future session
  // committing a contract change nobody decided on. This turns it off.
  agentRules: false,
  // Next 16.5 also writes an AGENTS.md with upgrade reminders on every
  // dev/build; this app's upgrades are decided by Tural, not by that file.
  experimental: { agentUpgrade: false },
};

export default nextConfig;
