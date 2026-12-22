import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'

// Embed the viewer, WebGL shaders and assets. No server is needed for this edition.
const out = process.argv[2] || 'dist/Bedroom-offline.html'
const { outputFiles } = await build({
  entryPoints: ['bedroom/study.js'],
  write: false,
  target: 'es2022',
  minify: true,
  format: 'iife',
  bundle: true,
  legalComments: 'inline',
})
const files = {}
for (const name of ['west.glb', 'west-room.spz', '0-world-full_res.spz']) {
  const bytes = readFileSync('public/bedroom/' + name)
  files[name] = 'data:application/octet-stream;base64,' + bytes.toString('base64')
}
const require = createRequire(import.meta.url)
const notices = ['three', '@sparkjsdev/spark', 'fflate']
  .map((pkg) => {
    const base = dirname(require.resolve(pkg))
    return pkg + '\n' + readFileSync(resolve(base, '../LICENSE'), 'utf8')
  })
  .join('\n')
const code = 'window.bedroomFiles=' + JSON.stringify(files) + ';\n' + outputFiles[0].text
const html = readFileSync('public/Bedroom.html', 'utf8')
  .replace('href="/?suite=west"', 'href="https://akwaabahouse.vercel.app/?suite=west"')
  .replace(
    '<script type="module" src="/js/study.js"></script>',
    () =>
      '<!--\n' + notices + '\n-->\n<script>' + code.replace(/<\/script/gi, '<\\/script') + '</script>',
  )
writeFileSync(out, html)
console.log('Portable study written to', out)
