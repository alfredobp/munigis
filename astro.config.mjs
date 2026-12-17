import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  ...(process.env.SITE_URL ? { site: process.env.SITE_URL } : {}),
  ...(process.env.BASE_PATH ? { base: process.env.BASE_PATH } : {}),
  output: "static",
  vite: {
    plugins: [tailwindcss()],
  },
});
