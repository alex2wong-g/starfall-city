import { build } from 'esbuild'
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises'
import { basename } from 'node:path'

const online = process.argv.includes('--pages')
const destination = online ? 'dist/pages' : 'dist'
const [html, css, license] = await Promise.all(
  ['index.html', 'src/style.css', 'node_modules/three/LICENSE'].map(p => readFile(p, 'utf8'))
)
const res = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  format: 'iife',
  target: ['es2020'],
  minify: true,
  loader: { '.webp': online ? 'file' : 'dataurl', '.mp3': online ? 'file' : 'dataurl' },
  legalComments: 'inline',
  ...(online && {
    outdir: destination + '/assets',
    publicPath: './assets',
    entryNames: '[name]-[hash]',
    assetNames: '[name]-[hash]'
  })
})

const script = res.outputFiles.find(f => f.path.endsWith('.js')) || res.outputFiles[0]
let output = html
  .replace(/<script data-source-only>.*?<\/script>/, '')
  .replace('<link rel="stylesheet" href="./src/style.css">', () => '<style>' + css + '</style>')
  .replace('</html>', () => '  <!-- Three.js\n' + license + '-->\n</html>')
const entry = /<script type="module" data-entry>.*?<\/script>/
await mkdir(destination, { recursive: true })

if (online) {
  const base = new URL(process.env.SITE_URL || 'https://alex2wong-g.github.io/starfall-city/')
  const revision = process.env.GITHUB_SHA || 'local'
  if (!/^(local|[a-f0-9]{40})$/.test(revision)) throw new Error('Unexpected revision')
  const assets = res.outputFiles
  await mkdir(destination + '/assets', { recursive: true })
  await Promise.all(assets.map(file => writeFile(file.path, file.contents)))
  await copyFile('docs/bridge.jpg', destination + '/cover.jpg')
  const meta = [
    '<link rel="canonical" href="' + base.href + '">',
    '<meta name="revision" content="' + revision + '">',
    '<meta property="og:type" content="website">',
    '<meta property="og:title" content="星夜之城 · 画中漫游">',
    '<meta property="og:description" content="漫步阿兹特克幻想湖城，飞进梵高的星空。按 B 在油画和方块世界间切换。">',
    '<meta property="og:url" content="' + base.href + '">',
    '<meta property="og:image" content="' + new URL('cover.jpg', base).href + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    ...assets
      .filter(f => f.path.endsWith('.webp') && !basename(f.path).startsWith('portal-'))
      .map(
        f => '<link rel="preload" as="image" crossorigin="anonymous" href="./assets/' + basename(f.path) + '">'
      )
  ]
  output = output
    .replace('</head>', () => '  ' + meta.join('\n  ') + '\n</head>')
    .replace(
      entry,
      () =>
        '<script defer src="./assets/' +
        basename(script.path) +
        '" onerror="document.body.dataset.ready=\'network\'"></script>'
    )
} else {
  output = output.replace(
    entry,
    () => '<script>' + script.text.replace(/<\/script/gi, '<\\/script') + '</script>'
  )
}
if (output.includes('data-entry') || output.includes('data-source-only') || output.includes('href="./src/')) {
  throw new Error('Development resources found in the production HTML')
}
await writeFile(destination + '/index.html', output)
if (!online) await copyFile('dist/index.html', 'dist/星夜之城.html')
const bytes =
  Buffer.byteLength(output) + (online ? res.outputFiles.reduce((n, f) => n + f.contents.length, 0) : 0)
console.log(online ? 'GitHub Pages' : 'Offline HTML', (bytes / 1048576).toFixed(2) + ' MiB')
