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
    modulePreload: {
      resolveDependencies: (_filename, deps) =>
        deps.filter(
          (dep) =>
            !dep.includes('three-vendor') &&
            !dep.includes('HeroCameraScene') &&
            !dep.includes('LabMapPanel') &&
            !dep.includes('charts'),
        ),
    },
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'react-vendor',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler|use-sync-external-store)[\\/]/,
              priority: 30,
            },
            {
              name: 'three-vendor',
              test: /[\\/]node_modules[\\/](three|@react-three)[\\/]/,
              priority: 20,
            },
            {
              name: 'charts',
              test: /[\\/]node_modules[\\/](recharts|victory-vendor|d3-|@reduxjs[\\/]toolkit|react-redux|reselect|es-toolkit)[\\/]/,
              priority: 15,
            },
            {
              name: 'i18n',
              test: /[\\/]node_modules[\\/](i18next|react-i18next)[\\/]/,
              priority: 10,
            },
            {
              name: 'locales-vi',
              test: /[\\/]src[\\/]i18n[\\/]locales[\\/]vi[\\/]/,
              priority: 10,
            },
            {
              name: 'locales-en',
              test: /[\\/]src[\\/]i18n[\\/]locales[\\/]en[\\/]/,
              priority: 10,
            },
            {
              name: 'router',
              test: /[\\/]node_modules[\\/]react-router/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
});
