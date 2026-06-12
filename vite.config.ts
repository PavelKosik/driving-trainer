import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// https://vite.dev + https://vitest.dev
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, open: false },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
  },
})
