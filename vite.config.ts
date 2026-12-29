import { copyFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { PassThrough, Readable } from 'node:stream'
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'
import { createContactHandler } from './api/contact.js'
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

function localContact(endpoint: string | undefined): Plugin {
  const handle = createContactHandler({ endpoint })
  const middleware: Connect.NextHandleFunction = async (request, response, next) => {
    if (request.url?.split('?')[0] !== '/api/contact') return next()
    const body = request.method === 'POST' ? request.pipe(new PassThrough()) : undefined
    try {
      const init = {
        method: request.method,
        headers: new Headers(request.headers as Record<string, string>),
        body: body && Readable.toWeb(body) as ReadableStream,
        duplex: 'half',
      }
      const protocol = 'encrypted' in request.socket && request.socket.encrypted ? 'https' : 'http'
      const url = `${protocol}://${request.headers.host ?? 'localhost'}/api/contact`
      const result = await handle(new Request(url, init), request.socket.remoteAddress)
      response.writeHead(result.status, Object.fromEntries(result.headers))
      response.end(await result.text())
    } catch {
      response.writeHead(500, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      response.end('{"state":"unconfirmed"}')
    } finally {
      if (body) {
        request.unpipe(body)
        body.destroy()
        request.resume()
      }
    }
  }
  return {
    name: 'local-contact',
    configureServer(server) { server.middlewares.use(middleware) },
    configurePreviewServer(server) { server.middlewares.use(middleware) },
  }
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [productionPolicy(), localContact(loadEnv(mode, process.cwd(), 'FORMSPREE_').FORMSPREE_URL?.trim()), {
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
}))
