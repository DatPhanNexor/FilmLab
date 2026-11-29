import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/recharts')) return 'charts';
          if (id.includes('node_modules/leaflet')) return 'leaflet-map';
          if (id.includes('node_modules/i18next') || id.includes('node_modules/react-i18next'))
            return 'i18n';
          if (id.includes('/src/i18n/locales/vi/')) return 'locales-vi';
          if (id.includes('/src/i18n/locales/en/')) return 'locales-en';
          if (id.includes('node_modules/react-router')) return 'router';
          return undefined;
        },
      },
    },
  },
});
