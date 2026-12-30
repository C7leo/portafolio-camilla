import { copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { renderReadingContent } from './src/app/reading/readingMarkup.js'
import vercel from './vercel.json' with { type: 'json' }

function productionPolicy(): Plugin {
  const headers = vercel.headers.find(rule => rule.source === '/(.*)')!.headers
  return {
    name: 'portfolio-production-policy',
    configurePreviewServer(server) {
      server.middlewares.use((_request, response, next) => {
        for (const { key, value } of headers) response.setHeader(key, value)
        next()
      })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [productionPolicy(), {
    name: 'portfolio-reading',
    transformIndexHtml(html) {
      return html.replace('<!-- portfolio-reading -->', renderReadingContent())
    },
  }, {
    name: 'libro-static-alias',
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        if (/^\/libro\.html(?:\?|$)/.test(request.url ?? '')) {
          request.url = request.url!.replace('/libro.html', '/index.html')
        }
        next()
      })
    },
    async writeBundle({ dir }) {
      if (dir) await copyFile(resolve(dir, 'index.html'), resolve(dir, 'libro.html'))
    },
  }],
  build: {
    assetsDir: 'assets/build',
    cssMinify: true,
    minify: true,
    modulePreload: { polyfill: false },
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: 'three', test: /[\\/]node_modules[\\/]three[\\/]/ }] },
      },
    },
  },
})
