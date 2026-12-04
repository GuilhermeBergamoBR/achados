import { createSerwistRoute } from "@serwist/turbopack";

// Serwist com Turbopack: o service worker é gerado por esta rota (estática) em /serwist/sw.js
const revision = process.env.VERCEL_GIT_COMMIT_SHA ?? crypto.randomUUID();

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  additionalPrecacheEntries: [{ url: "/offline", revision }],
  swSrc: "src/app/sw.ts",
  useNativeEsbuild: true,
});
