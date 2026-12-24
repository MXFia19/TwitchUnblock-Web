import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/** dev only: no CSP (hot reload is inline) and an optional Twitch app for localhost,
 *  VITE_TWITCH_CLIENT_ID in client/.env.local */
const devPage = (clientId: string | undefined): Plugin => ({
  name: 'dev-page',
  apply: 'serve',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => ({
      html: html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ''),
      tags: clientId
        ? [{ tag: 'script', children: `window.TU_CONFIG=Object.assign({twitchClientId:${JSON.stringify(clientId)}},window.TU_CONFIG)`, injectTo: 'head-prepend' }]
        : [],
    }),
  },
})

// the site is served as is from ../public: the build goes there, with fixed names for sw.js
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), devPage(loadEnv(mode, import.meta.dirname).VITE_TWITCH_CLIENT_ID)],
  publicDir: '../public',
  server: { port: 5173, strictPort: true, fs: { allow: ['..'] } },
  build: {
    outDir: '../public',
    emptyOutDir: false,
    copyPublicDir: false,
    chunkSizeWarningLimit: 1200,
    license: { fileName: 'assets/app/LICENSES.md' },
    rollupOptions: {
      output: {
        entryFileNames: 'assets/app/[name].js',
        chunkFileNames: 'assets/app/[name].js',
        assetFileNames: 'assets/app/[name][extname]',
      },
    },
  },
}))
