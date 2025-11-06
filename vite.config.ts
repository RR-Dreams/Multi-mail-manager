import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    proxy: {
      // Proxy any /api requests to the backend to avoid CORS during local development.
      // Configure your VITE_API_BASE_URL to "/api" when running locally.
      '/api': {
        target: 'https://mail.medamoove.live',
        changeOrigin: true,
        secure: false,
        // Strip the /api prefix and forward to /api/v1 on the target
        rewrite: (path) => path.replace(/^\/api/, '/api/v1'),
        // Rewrite cookie domain so Set-Cookie from the backend can be set for localhost in dev
        // This is important if the backend uses cookie-based sessions instead of returning tokens.
        cookieDomainRewrite: 'localhost',
      },
    },
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
