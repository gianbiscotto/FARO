import { fileURLToPath, URL } from 'url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [vue()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    base: env.BASE_PATH || '/',
    server: {
      // Porta attesa dal backend (FRONTEND_URL=http://localhost:5173 nel .env del backend)
      port: 5173,
      // In sviluppo le chiamate a /api vanno al backend Express: così browser e API
      // sono sulla stessa origine e il cookie HTTP-only auth_token funziona senza problemi di CORS.
      proxy: {
        '/api': env.BACKEND_URL || 'http://localhost:3000'
      }
    }
  }
})
