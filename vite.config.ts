import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Dev server proxies the REST API to the Spring Boot monolith on :8080.
// Production: `npm run build` then `mvnw -Pbundle package` serves this build from the jar.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:8080', changeOrigin: true },
      '/swagger-ui': { target: 'http://localhost:8080', changeOrigin: true },
      '/swagger-ui.html': { target: 'http://localhost:8080', changeOrigin: true },
      '/v3/api-docs': { target: 'http://localhost:8080', changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
});
