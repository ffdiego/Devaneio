import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const server = 'http://localhost:5079';

export default defineConfig({
  plugins: [react()],
  server: { port: 5174, proxy: { '/ws': { target: server, ws: true }, '/packs': server } },
  build: { outDir: '../wwwroot', emptyOutDir: true },
});
