import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// /api/* is served by backend/src/server.ts (npm run api in backend/).
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { "/api": "http://localhost:3001" },
  },
});
