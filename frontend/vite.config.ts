import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 50006,
    host: true,
    open: true,
    proxy: {
      '/api': {
        target: 'http://localhost:40006',
        changeOrigin: true,
        secure: false,
      },
      '/ws': {
        target: 'ws://localhost:40006',
        ws: true,
        changeOrigin: true,
      }
    }
  },
  preview: {
    port: 50006,
    host: true,
  }
})