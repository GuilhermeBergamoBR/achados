import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  typedRoutes: true,
  // pacote do monorepo publicado como TypeScript puro (schemas Zod, DeepLinks, regras do dispatcher)
  transpilePackages: ["@achados/shared"],
};
export default withSerwist(config);
