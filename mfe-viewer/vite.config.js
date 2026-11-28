import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf-8'));

export default defineConfig({
  plugins: [
    vue({
      features: {
        customElement: true
      }
    })
  ],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    __VUE_OPTIONS_API__: true,
    __VUE_PROD_DEVTOOLS__: false,
    __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false,
    __MFE_VERSION__: JSON.stringify(pkg.version)
  },
  server: {
    port: 3002,
    cors: true
  },
  preview: {
    port: 3002,
    cors: true
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    lib: {
      entry: resolve(__dirname, 'src/main.js'),
      formats: ['es'],
      fileName: () => 'todo-viewer.js'
    },
    rollupOptions: {
      output: {
        entryFileNames: 'todo-viewer.js',
        chunkFileNames: 'assets/viewer-[hash].js',
        manualChunks(id) {
          if (id.includes('node_modules') || id.includes('TodoViewer.ce.vue')) {
            return 'bundle';
          }
        }
      }
    }
  }
});
