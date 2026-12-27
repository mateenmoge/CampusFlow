import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    // Allows the sandbox preview proxy host to reach the dev server.
    allowedHosts: true,
    hmr: { clientPort: 443, protocol: 'wss' },
  },
})
