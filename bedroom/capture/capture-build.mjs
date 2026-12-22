import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const { build } = createRequire(resolve('package.json'))('esbuild')
const src =
  readFileSync('src/house.js', 'utf8') +
  '\n' +
  readFileSync(new URL('./capture-view.js', import.meta.url), 'utf8')
await build({
  stdin: { contents: src, loader: 'js', resolveDir: resolve('src') },
  outfile: 'dist/js/capture.js',
  bundle: true,
  format: 'esm',
  target: 'es2022',
})
writeFileSync(
  'dist/capture.html',
  readFileSync('public/Walkthrough.html', 'utf8').replace('js/house.js', 'js/capture.js'),
)
