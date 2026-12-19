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
      // DISABLE_HMR=true turns off HMR and file watching, which avoids reloads
      // and CPU use while an agent edits many files.
      hmr: process.env.DISABLE_HMR !== 'true',
      // In-progress browser downloads are locked (EBUSY) and tmp/ only holds local scratch work.
      // Each generated report file would reload every open page, browser tests included (CDI-158).
      watch: process.env.DISABLE_HMR === 'true' ? null : { ignored: ['**/*.crdownload', '**/tmp/**', '**/coverage/**', '**/test-results/**'] },
    },
  };
});
