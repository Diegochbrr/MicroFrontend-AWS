import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf-8'));

export default defineConfig({
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    __MFE_VERSION__: JSON.stringify(pkg.version)
  },
  server: {
    port: 3001,
    cors: true
  },
  preview: {
    port: 3001,
    cors: true
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    lib: {
      entry: resolve(__dirname, 'src/main.js'),
      formats: ['es'],
      fileName: () => 'todo-editor.js'
    },
    rollupOptions: {
      output: {
        entryFileNames: 'todo-editor.js',
        chunkFileNames: 'assets/editor-[hash].js',
        manualChunks(id) {
          if (id.includes('node_modules') || id.includes('TodoEditorApp')) {
            return 'bundle';
          }
        }
      }
    }
  }
});
