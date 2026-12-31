import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
    plugins: [react(), tailwindcss()],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('/node_modules/')) return;
            if (id.includes('/node_modules/html2canvas/')) return 'html2canvas';
            if (id.includes('/node_modules/jspdf/')) return 'pdf-engine';
            if (id.includes('/node_modules/pako/')) return 'pdf-compression';
            if (id.includes('/node_modules/fflate/')) return 'pdf-zip';
            if (id.includes('/node_modules/motion-dom/')) return 'motion-dom';
            if (id.includes('/node_modules/framer-motion/')) return 'framer-motion';
            if (id.includes('/node_modules/motion-utils/')) return 'motion-utils';
          }
        }
      }
    },
    define: {
      'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      }
    }
  };
});
