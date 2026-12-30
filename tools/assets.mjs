import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
await mkdir('src/art', { recursive: true })
for (const name of ['sky', 'frieze', 'slate', 'sun']) {
  const result = await sharp('sources/art/' + name + '.png')
    .webp({ quality: name === 'sky' ? 95 : 89, effort: 5 })
    .toFile('src/art/' + name + '.webp')
  console.log(name, result.width, result.height, result.size)
}
