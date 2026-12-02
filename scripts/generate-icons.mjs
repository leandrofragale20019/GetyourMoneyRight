// Erzeugt PNG-Icons aus public/favicon.svg (npm run icons).
import sharp from 'sharp'
import { readFile } from 'node:fs/promises'

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url))
// iOS rundet selbst ab → apple-touch-icon ohne transparente Ecken (volle Fläche).
const fullBleed = Buffer.from(svg.toString().replace('rx="114"', 'rx="0"'))
// Maskable: Motiv mit Sicherheitsabstand auf voller Fläche.
const maskable = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#12b07c"/><g transform="translate(76 76) scale(0.703)">${svg
    .toString()
    .replace(/^<svg[^>]*>/, '')
    .replace('</svg>', '')}</g></svg>`,
)

const out = (f) => new URL(`../public/${f}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
await sharp(fullBleed).resize(180, 180).png().toFile(out('apple-touch-icon.png'))
await sharp(svg).resize(192, 192).png().toFile(out('icon-192.png'))
await sharp(svg).resize(512, 512).png().toFile(out('icon-512.png'))
await sharp(maskable).resize(512, 512).png().toFile(out('icon-maskable-512.png'))
console.log('Icons erzeugt.')
