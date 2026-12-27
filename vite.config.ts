import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  // finity.alon.one is served from the domain root on GitHub Pages.
  base: "/",
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      workbox: { globPatterns: ["**/*.{js,css,html,woff2,svg,png}"] },
      manifest: {
        name: "Finity",
        short_name: "Finity",
        display: "standalone",
        theme_color: "#08132e",
        background_color: "#08132e",
        icons: [192, 512].map((n) => ({
          src: `/${n}.png`,
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
    }),
  ],
});
