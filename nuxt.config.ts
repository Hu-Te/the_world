export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',

  ssr: true,
  spaLoadingTemplate: './spa-loading-template.html',

  routeRules: {
    '/': { ssr: false },
  },

  devtools: { enabled: false },

  devServer: {
    host: '0.0.0.0',
    port: 3111,
  },

  app: {
    head: {
      htmlAttrs: { lang: 'zh-CN' },
      title: 'HUTE — 空间交互作品集',
      link: [
        {
          rel: 'icon',
          href:
            'data:image/svg+xml,' +
            encodeURIComponent(
              '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 50 34"><path fill="#abeaff" d="M11 1h10L10 33H0zM26 1h9l-4 11H18l-3 9h13l-4 12h-9zM40 1h10L39 33H29z"/></svg>',
            ),
        },
      ],
      meta: [{ charset: 'utf-8' }, { name: 'viewport', content: 'width=device-width, initial-scale=1' }],
    },
  },

  typescript: {
    strict: true,
    typeCheck: false,
  },

  vite: {
    server: {
      proxy: {
        '/api': 'http://127.0.0.1:8787',
        '/preview': 'http://127.0.0.1:8787',
        '/p': 'http://127.0.0.1:8787',
      },
    },
  },
})
