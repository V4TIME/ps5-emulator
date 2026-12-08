import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: '/ps5-emulator/',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
})
