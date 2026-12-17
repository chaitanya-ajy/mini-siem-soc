import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('/scheduler/')) {
            return 'vendor-react'
          }
          if (id.includes('/react-router') || id.includes('/@remix-run/')) {
            return 'vendor-router'
          }
          if (id.includes('/recharts/')) {
            return 'vendor-recharts'
          }
          if (id.includes('/d3-') || id.includes('/victory-vendor/')) {
            return 'vendor-charts-core'
          }
          if (id.includes('/motion/') || id.includes('/framer-motion/')) {
            return 'vendor-motion'
          }
          if (id.includes('/radix-ui/') || id.includes('/@radix-ui/')) {
            return 'vendor-radix'
          }
          if (id.includes('/lucide-react/')) {
            return 'vendor-icons'
          }
          if (
            id.includes('/axios/') ||
            id.includes('/sonner/') ||
            id.includes('/next-themes/') ||
            id.includes('/class-variance-authority/') ||
            id.includes('/clsx/') ||
            id.includes('/tailwind-merge/')
          ) {
            return 'vendor-utils'
          }
        },
      },
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false,
      }
    }
  }
})
