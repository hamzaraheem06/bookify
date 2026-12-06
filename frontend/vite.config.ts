import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite dev server + React plugin. The frontend runs on port 5173 and proxies
// all /api requests to the FastAPI backend on port 8000, so the browser only
// ever talks to one origin (no CORS needed in development).
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
});