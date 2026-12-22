import { build } from 'esbuild'
import { cpSync, mkdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve, extname } from 'node:path'

mkdirSync('dist', { recursive: true })
cpSync('public', 'dist', { recursive: true })
await build({
  entryPoints: { start: 'src/start.js', house: 'src/house.js', study: 'bedroom/study.js' },
  outdir: 'dist/js',
  target: 'es2022',
  bundle: true,
  splitting: true,
  minify: true,
  format: 'esm',
  logLevel: 'info',
})
if (process.argv.includes('--serve')) {
  const routes = {
    '/': '/index.html',
    '/lab': '/index.html',
    '/house': '/index.html',
    '/bedroom': '/Bedroom.html',
    '/gallery': '/Gallery.html',
  }
  const types = {
    '.jpg': 'image/jpeg',
    '.png':'image/png',
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript',
    '.md': 'text/plain; charset=utf-8',
    '.json': 'application/json',
  }
  createServer((req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname
    const file = resolve('dist', '.' + (routes[path] || path))
    if (!file.startsWith(resolve('dist') + '/') || !existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404)
      res.end()
      return
    }
    res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream')
    res.end(readFileSync(file))
  }).listen(4198, '127.0.0.1', () => console.log('http://127.0.0.1:4198'))
}
