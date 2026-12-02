import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './', // działa też w podfolderze (GitHub Pages: /nazwa-repo/)
  plugins: [react()],
  server: { port: 5173, host: true },
});
