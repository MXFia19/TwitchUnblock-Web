import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { build, defineConfig, loadEnv, type Plugin } from 'vite'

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

/** a bundle of its own: it runs without waiting for index.js, and sw.js can serve either from another version */
const firstBundle = (): Plugin => ({
  name: 'first-bundle',
  apply: 'build',
  writeBundle: async () => {
    await build({
      configFile: false,
      logLevel: 'warn',
      publicDir: false,
      build: {
        outDir: '../public',
        emptyOutDir: false,
        rollupOptions: { input: 'src/first.ts', output: { entryFileNames: 'assets/app/first.js' } },
      },
    })
  },
  transformIndexHtml: {
    order: 'post',
    handler: (html) => html.replace(/( *)<script type="module" crossorigin src="\/assets\/app\/index\.js">/, '$1<script type="module" crossorigin src="/assets/app/first.js"></script>\n$&'),
  },
})

// the site is served as is from ../public: the build goes there, with fixed names for sw.js
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), firstBundle(), devPage(loadEnv(mode, import.meta.dirname).VITE_TWITCH_CLIENT_ID)],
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
