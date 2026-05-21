import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const PRODUCTION_API = "https://kisancore-ai-copy.onrender.com";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      "/api": {
        target: PRODUCTION_API,
        changeOrigin: true,
        secure: true,
      },
    },
  },
});
