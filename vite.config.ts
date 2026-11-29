import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// API base URL: API_BASE_URL (evaluation) > VITE_API_BASE_URL (build-time/.env) > local default.
const apiBaseUrl = (
  process.env.API_BASE_URL ||
  process.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8000"
).replace(/\/+$/, "");

export default defineConfig({
  plugins: [react()],
  define: {
    __API_BASE_URL__: JSON.stringify(apiBaseUrl),
  },
  server: { host: "127.0.0.1", port: 5173 },
  preview: { host: "127.0.0.1", port: 4173 },
  build: { sourcemap: false, chunkSizeWarningLimit: 900 },
});
