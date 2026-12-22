import type { NextConfig } from 'next';

// `npm run export` builds a plain static folder. Set NEXT_PUBLIC_BASE_PATH to host it under a
// sub path, for example /apps/ufuq inside Macfolio.
const config: NextConfig = {
  output: process.env.BAAND_EXPORT ? 'export' : undefined,
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
  trailingSlash: true,
  images: { unoptimized: true },
  devIndicators: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
};
export default config;
