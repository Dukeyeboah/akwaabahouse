// Extract the two full-resolution PNGs embedded in the mesh and write an Image Blaster project.
import { readFileSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = process.argv[2] || 'dist/bedroom-export'
const source = 'public/bedroom'
const project = join(root, 'worlds/akwaaba-bedroom')
const world = join(project, 'output/world')
const files = readFileSync(join(source, 'west.glb'))
const start = 20 + files.readUInt32LE(12)
const gltf = JSON.parse(files.subarray(20, start).toString())
const images = ['Empty-room.png', 'West-bedroom.png']
mkdirSync(world, { recursive: true })
mkdirSync(join(project, 'source'), { recursive: true })
for (const [i, image] of gltf.images.entries()) {
  const view = gltf.bufferViews[image.bufferView]
  const first = start + 8 + view.byteOffset
  const path = join(root, images[i])
  writeFileSync(path, files.subarray(first, first + view.byteLength), { flag: 'wx' })
  copyFileSync(path, join(world, i ? '0-world-thumbnail.png' : '0-world-plate.png'))
  if (i) copyFileSync(path, join(project, 'source/0-west-bedroom.png'))
}
for (const name of ['0-world-full_res.spz', '0-world.glb', '0-world.json']) {
  copyFileSync(join(source, name), join(world, name))
}
writeFileSync(
  join(project, 'project.json'),
  JSON.stringify(
    {
      schema_version: 1,
      slug: 'akwaaba-bedroom',
      display_name: 'Akwaaba West Bedroom',
    },
    null,
    2,
  ) + '\n',
)
console.log('Exported the reference images and the Image Blaster project to', root)
