import { join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { build, defineConfig, loadEnv, type Plugin } from 'vite'

/** dev only: no CSP (hot reload is inline) and optional apps for localhost, in client/.env.local:
 *  VITE_TWITCH_CLIENT_ID, KICK_CLIENT_ID and KICK_CLIENT_SECRET */
const devPage = (env: Record<string, string>): Plugin => ({
  name: 'dev-page',
  apply: 'serve',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => ({
      html: html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, ''),
      tags: [{ tag: 'script', children: `window.TU_CONFIG=Object.assign(${JSON.stringify({ twitchClientId: env.VITE_TWITCH_CLIENT_ID, kickClientId: env.KICK_CLIENT_ID })},window.TU_CONFIG)`, injectTo: 'head-prepend' }],
    }),
  },
})

/** dev only: the worker's own answer for /api/kick, the secret stays in this process */
const devKick = (env: Record<string, string>): Plugin => ({
  name: 'dev-kick',
  apply: 'serve',
  configureServer: (server) => {
    server.middlewares.use('/api/kick', async (req, res) => {
      const chunks: Buffer[] = []
      for await (const chunk of req) chunks.push(chunk as Buffer)
      const { default: worker } = await server.ssrLoadModule(join(import.meta.dirname, '../worker.js'))
      const body = req.method === 'POST' ? Buffer.concat(chunks) : undefined
      const answer: Response = await worker.fetch(new Request('http://localhost/api/kick', { method: req.method, body }), env, {})
      res.writeHead(answer.status, Object.fromEntries(answer.headers)).end(await answer.text())
    })
  },
})

const devOnly = (env: Record<string, string>) => [devPage(env), devKick(env)]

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
  plugins: [react(), tailwindcss(), firstBundle(), ...devOnly(loadEnv(mode, import.meta.dirname, ['VITE_', 'KICK_']))],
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
