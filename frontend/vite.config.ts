import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// The backend serves everything under /redis/api (server.servlet.context-path).
// Proxy that prefix to the Spring Boot app. Target is overridable via
// VITE_PROXY_TARGET (default http://localhost:8080).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/redis': {
          target: env.VITE_PROXY_TARGET || 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
  };
});
