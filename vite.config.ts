import { productionApi } from './server/production.mjs'
import * as catalog from './src/shared/data/mock.ts'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const root = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
    server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.production-data/**', '**/*.sqlite*'] } },
  plugins: [react(), tailwindcss(), {
    name: 'production-service',
    configureServer(server) { server.middlewares.use(productionApi(catalog)) },
    configurePreviewServer(server) { server.middlewares.use(productionApi(catalog)) },
  }],
  build: {
    rollupOptions: {
      input: {
        main: resolve(root, 'index.html'),
        "anims-bms": resolve(root, 'pages/anims-bms/index.html'),
        "login": resolve(root, 'pages/login/index.html'),
        "production-applications": resolve(root, 'pages/production-applications/index.html'),
        "production-entry": resolve(root, 'pages/production-entry/index.html'),
        "production-setup": resolve(root, 'pages/production-setup/index.html'),
        "quality-inspections": resolve(root, 'pages/quality-inspections/index.html'),
        "session-confirmation": resolve(root, 'pages/session-confirmation/index.html'),
      },
    },
  },
})


