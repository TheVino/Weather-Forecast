import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  clearScreen: false,
  server: { port: 1420, strictPort: true },
  build: {
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'index.html'),
        settings: resolve(__dirname, 'settings.html'),
        demo: resolve(__dirname, 'demo.html'),
      },
    },
  },
})
