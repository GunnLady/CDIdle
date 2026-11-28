import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import {validateAlphaPublicEnv} from './scripts/alpha-public-env';

export default defineConfig(({mode}) => {
  if (mode === 'alpha') {
    validateAlphaPublicEnv({...loadEnv(mode, process.cwd(), ''), ...process.env});
  }
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      // Keep production output aligned with the project's existing TypeScript
      // target and the current PC browser scope.
      target: "es2022",
      minify: "terser",
      // Fold opportunities exposed by the first pass as the sprite catalog grows.
      terserOptions: { compress: { passes: 2 } },
      rollupOptions: {
        output: {
          // Limit wrapper/compression overhead without collapsing substantive route chunks.
          experimentalMinChunkSize: 32_000,
          manualChunks(id) {
            if (id.includes('node_modules')) return 'vendor';
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      // In-progress browser downloads are locked (EBUSY) and tmp/ only holds local scratch work.
      watch: process.env.DISABLE_HMR === 'true' ? null : { ignored: ['**/*.crdownload', '**/tmp/**'] },
    },
  };
});
