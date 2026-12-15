import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { CHOICE_CLIPS, OPENING_CLIPS, RECORDING } from './src/system/recording.js'

// The GitHub Pages build keeps the repository subpath. The Android build uses
// relative URLs because the same bundle is served from inside the APK.
const appBuild = process.env.APP_BUILD === '1'

function consoleCore() {
  const target = 'crates/console-core/target'
  let bytes
  return {
    name: 'console-core',
    buildStart() {
      execFileSync('cargo', ['build', '--release', '--offline', '--locked', '--target', 'wasm32-unknown-unknown',
        '--target-dir', target, '--manifest-path', 'crates/console-core/Cargo.toml'], { stdio: 'inherit' })
      execFileSync('wasm-bindgen', ['--target', 'web', '--no-typescript', '--omit-default-module-path',
        '--out-dir', `${target}/bindgen`, `${target}/wasm32-unknown-unknown/release/console_core.wasm`], { stdio: 'inherit' })
      bytes = readFileSync(`${target}/bindgen/console_core_bg.wasm`)
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/ps5-emulator/console.wasm') return next()
        res.setHeader('Content-Type', 'application/wasm')
        res.end(bytes)
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'console.wasm', source: bytes })
      const setup = Object.values(CHOICE_CLIPS).flat(2).map(name => `transitions/${name}`)
      for (const fileName of ['ps5-startup.mp4', ...OPENING_CLIPS, ...setup, 'transitions/text-page.mp4', RECORDING,
        'instagram-logo.png', 'gta6-logo.png', 'site.webmanifest', 'favicon-32.png', 'favicon-64.png',
        'apple-touch-icon.png', 'icon-192.png', 'icon-512.png']) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(`public/${fileName}`) })
      }
    },
  }
}

export default defineConfig({
  base: appBuild ? './' : '/ps5-emulator/',
  plugins: [react(), consoleCore()],
  build: { copyPublicDir: false },
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
})
