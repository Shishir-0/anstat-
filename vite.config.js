import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load environment variables from .env files and process.env
  const env = loadEnv(mode, process.cwd(), '')
  const gtmId =
    env.VITE_GTM_ID ||
    env.NEXT_PUBLIC_GTM_ID ||
    process.env.VITE_GTM_ID ||
    process.env.NEXT_PUBLIC_GTM_ID ||
    'GTM-KLWZSR8N'

  const devApiProxyTarget = (env.VITE_DEV_API_PROXY_TARGET || process.env.VITE_DEV_API_PROXY_TARGET || '').trim()

  const apiProxyConfig = devApiProxyTarget
    ? {
        '/api': {
          target: devApiProxyTarget,
          changeOrigin: true,
          secure: true,
        },
      }
    : undefined

  const phpApiGuardMiddleware = (req, res, next) => {
    const pathname = (req.url || '').split('?')[0]
    if (/^\/api\/(?:scoop-racer(?:\/|$)|.*\.php$)/i.test(pathname)) {
      res.statusCode = 503
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      res.end(
        JSON.stringify({
          ok: false,
          code: 'php_runtime_required',
          error:
            'Local Vite dev/preview does not execute PHP. Start a local PHP server (php -S 127.0.0.1:8000 -t public) and set VITE_DEV_API_PROXY_TARGET=http://127.0.0.1:8000 in .env.local.',
        })
      )
      return
    }
    next()
  }

  return {
    base: '/',
    server: apiProxyConfig ? { proxy: apiProxyConfig } : undefined,
    preview: apiProxyConfig ? { proxy: apiProxyConfig } : undefined,
    plugins: [
      react(),
      tailwindcss(),
      ...(!devApiProxyTarget
        ? [
            {
              name: 'scoop-racer-php-guard',
              configureServer(server) {
                server.middlewares.use(phpApiGuardMiddleware)
              },
              configurePreviewServer(server) {
                server.middlewares.use(phpApiGuardMiddleware)
              },
            },
          ]
        : []),
      {
        name: 'html-gtm-inject',
        transformIndexHtml(html) {
          return html
            .replace(/%VITE_GTM_ID%/g, gtmId)
            .replace(/%NEXT_PUBLIC_GTM_ID%/g, gtmId)
        },
      },
    ],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      cssCodeSplit: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('framer-motion')) {
                return 'vendor-motion'
              }
              if (
                id.includes('react') ||
                id.includes('react-dom') ||
                id.includes('react-router-dom') ||
                id.includes('react-helmet-async')
              ) {
                return 'vendor-framework'
              }
            }
          },
        },
      },
    },
  }
})

