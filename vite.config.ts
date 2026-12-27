import { copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [{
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
  },
})
