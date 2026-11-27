import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

const out = 'public/icons'
await mkdir(out, { recursive: true })

const logoSvg = (padding = 0) => {
  const size = 512
  const inset = Math.round(size * padding)
  const inner = size - inset * 2
  const scale = inner / size
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
    <rect width="512" height="512" rx="${Math.round(112 * scale)}" fill="#0f172a"/>
    <g transform="translate(${inset} ${inset}) scale(${scale})">
      <path d="M150 196h212l-52-52" fill="none" stroke="#ffffff" stroke-width="38" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M362 316H150l52 52" fill="none" stroke="#3b82f6" stroke-width="38" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
  </svg>`
}

const targets = [
  { file: 'icon-192.png', size: 192, padding: 0 },
  { file: 'icon-512.png', size: 512, padding: 0 },
  { file: 'maskable-512.png', size: 512, padding: 0.12 },
  { file: 'apple-touch-icon.png', size: 180, padding: 0 },
  { file: 'favicon-32.png', size: 32, padding: 0 },
]

for (const target of targets) {
  await sharp(Buffer.from(logoSvg(target.padding))).resize(target.size, target.size).png().toFile(`${out}/${target.file}`)
  console.log(`generated ${out}/${target.file}`)
}
