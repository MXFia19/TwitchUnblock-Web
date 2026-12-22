import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// El motor (api.js, player.js…) vive en ../public.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  publicDir: '../public',
  server: { port: 5173, strictPort: true, fs: { allow: ['..'] } },
})
