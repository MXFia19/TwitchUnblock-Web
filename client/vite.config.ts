import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/** Solo en `dev`: sin CSP (la recarga en vivo usa un script en línea) y con
 *  otra app de Twitch para iniciar sesión en localhost, si se pone
 *  VITE_TWITCH_CLIENT_ID en client/.env.local (no se sube). */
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

// El sitio se publica tal cual está en ../public, sin compilar en el servidor:
// `build` deja ahí index.html y assets/app/, con nombres fijos (sw.js guarda
// una copia por archivo). El motor (api.js, player.js…) también vive ahí.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), devPage(loadEnv(mode, import.meta.dirname).VITE_TWITCH_CLIENT_ID)],
  publicDir: '../public',
  server: { port: 5173, strictPort: true, fs: { allow: ['..'] } },
  build: {
    outDir: '../public',
    emptyOutDir: false,
    copyPublicDir: false,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/app/[name].js',
        chunkFileNames: 'assets/app/[name].js',
        assetFileNames: 'assets/app/[name][extname]',
      },
    },
  },
}))
