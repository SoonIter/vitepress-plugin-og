import { Buffer } from 'node:buffer'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import sharp from 'sharp'

const templates = new Map()
const baseImages = new Map()

function escapeHtml(unsafe) {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function createTextLayerSvg(template, data) {
  const textElements = template.match(/<text[^>]*>[\s\S]*?<\/text>/g) || []
  const textWithPlaceholders = textElements.filter(element => /\{\{[^}]+\}\}/.test(element))

  const processedText = textWithPlaceholders.map(element =>
    element.replace(/\{\{([^}]+)\}\}/g, (_, name) => data[name] || ''),
  )

  const svgHeader = template.match(/<svg[^>]*>/)?.[0] || '<svg>'
  return `${svgHeader}${processedText.join('')}</svg>`
}

export default async function generateOgImageWorker(task) {
  const { title, output, ogTemplate, maxTitleSizePerLine } = task

  if (existsSync(output)) {
    return
  }

  if (!templates.has(ogTemplate)) {
    templates.set(ogTemplate, readFileSync(ogTemplate, 'utf-8'))
  }
  const template = templates.get(ogTemplate)

  if (!baseImages.has(ogTemplate)) {
    const baseSvg = template.replace(/\{\{([^}]+)\}\}/g, '')
    const baseImageBuffer = sharp(Buffer.from(baseSvg))
      .resize(1200, 630)
      .png()
      .toBuffer()
    baseImages.set(ogTemplate, baseImageBuffer)
  }

  mkdirSync(dirname(output), { recursive: true })

  const lines = title
    .trim()
    .split(new RegExp(`(.{0,${maxTitleSizePerLine}})(?:\\s|$)`, 'g'))
    .filter(Boolean)

  const data = {
    line1: lines[0] ? escapeHtml(lines[0]) : '',
    line2: lines[1] ? escapeHtml(lines[1]) : '',
    line3: lines[2] ? escapeHtml(lines[2]) : '',
  }

  const textOnlySvg = createTextLayerSvg(template, data)

  const textLayerBuffer = await sharp(Buffer.from(textOnlySvg))
    .resize(1200, 630)
    .png()
    .toBuffer()

  const baseImageBuffer = await baseImages.get(ogTemplate)
  await sharp(baseImageBuffer)
    .composite([{
      input: textLayerBuffer,
      blend: 'over',
    }])
    .png()
    .toFile(output)
}
