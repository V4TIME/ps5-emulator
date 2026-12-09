import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The GitHub Pages build keeps the repository subpath. The Android build uses
// relative URLs because the same bundle is served from inside the APK.
const appBuild = process.env.APP_BUILD === '1'

export default defineConfig({
  base: appBuild ? './' : '/ps5-emulator/',
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
})
