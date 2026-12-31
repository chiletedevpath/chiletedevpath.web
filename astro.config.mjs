import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://chiletedevpath.com",
  build: {
    assets: process.env.PUBLIC_PLATFORM_RELEASE === "true" ? "acceso/_astro" : "_astro",
  },
  redirects: {
    "/comunidad/": "/",
    "/en/comunidad/": "/en/",
  },
  integrations: [
    sitemap({
      filter: (page) =>
        !page.endsWith("/sw.js") && !page.includes("/comunidad/") && !page.includes("/acceso/"),
    }),
  ],
  vite: {
    build: {
      sourcemap: false,
    },
  },
});
