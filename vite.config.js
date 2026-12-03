import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: process.env.GITHUB_PAGES === 'true' ? '/Ai-Chatbot-Restaurant/' : '/',
  envPrefix: ['VITE_', 'API_'],
  optimizeDeps: {
    include: [
      'three',
      'three/examples/jsm/environments/RoomEnvironment.js',
      'gsap',
      'gsap/ScrollTrigger',
      'framer-motion',
      'lucide-react',
      '@supabase/supabase-js'
    ]
  },
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-motion': ['framer-motion'],
          'vendor-supabase': ['@supabase/supabase-js']
        }
      }
    }
  }
});
