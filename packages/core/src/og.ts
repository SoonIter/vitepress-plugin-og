import type { ResolvedOptions } from './types.js'
import { Buffer } from 'node:buffer'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import Tinypool from 'tinypool'

const templates = new Map<string, string>()
const baseImages = new Map<string, Promise<Buffer>>()

let pool: Tinypool | null = null

function getPool(): Tinypool {
  if (!pool) {
    pool = new Tinypool({
      filename: fileURLToPath(new URL('./og-worker.js', import.meta.url)),
      // minThreads: 1,
      // maxThreads: Math.max(1, cpus().length - 1),
      minThreads: 8,
      maxThreads: 8,
    })
  }
  return pool
}

export interface OgImageTask {
  title: string
  output: string
}

export async function generateOgImagesBatch(
  tasks: OgImageTask[],
  options: ResolvedOptions,
): Promise<void> {
  const workerPool = getPool()

  const promises = tasks.map(task =>
    workerPool.run({
      title: task.title,
      output: task.output,
      ogTemplate: options.ogTemplate,
      maxTitleSizePerLine: options.maxTitleSizePerLine,
    }),
  )

  await Promise.all(promises)
}

export async function destroyPool(): Promise<void> {
  if (pool) {
    await pool.destroy()
    pool = null
  }
}

function escapeHtml(unsafe: string) {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

export async function generateOgImage(
  { title }: { title: string },
  output: string,
  options: ResolvedOptions,
): Promise<void> {
  if (existsSync(output)) {
    return
  }

  if (!templates.has(options.ogTemplate)) {
    templates.set(options.ogTemplate, readFileSync(options.ogTemplate, 'utf-8'))
  }
  const ogTemplate = templates.get(options.ogTemplate)!

  if (!baseImages.has(options.ogTemplate)) {
    const baseSvg = ogTemplate.replace(/\{\{([^}]+)\}\}/g, '')
    const baseImageBuffer = sharp(Buffer.from(baseSvg))
      .resize(1200, 630)
      .png()
      .toBuffer()
    baseImages.set(options.ogTemplate, baseImageBuffer)
  }

  mkdirSync(dirname(output), { recursive: true })

  const lines = title
    .trim()
    .split(new RegExp(`(.{0,${options.maxTitleSizePerLine}})(?:\\s|$)`, 'g'))
    .filter(Boolean)

  const data: Record<string, string> = {
    line1: lines[0] ? escapeHtml(lines[0]) : '',
    line2: lines[1] ? escapeHtml(lines[1]) : '',
    line3: lines[2] ? escapeHtml(lines[2]) : '',
  }

  const textOnlySvg = createTextLayerSvg(ogTemplate, data)

  const textLayerBuffer = await sharp(Buffer.from(textOnlySvg))
    .resize(1200, 630)
    .png()
    .toBuffer()

  const baseImageBuffer = await baseImages.get(options.ogTemplate)!
  await sharp(baseImageBuffer)
    .composite([{
      input: textLayerBuffer,
      blend: 'over',
    }])
    .png()
    .toFile(output)
}

function createTextLayerSvg(template: string, data: Record<string, string>): string {
  const textElements = template.match(/<text[^>]*>[\s\S]*?<\/text>/g) || []
  const textWithPlaceholders = textElements.filter(element => /\{\{[^}]+\}\}/.test(element))

  const processedText = textWithPlaceholders.map(element =>
    element.replace(/\{\{([^}]+)\}\}/g, (_, name) => data[name] || ''),
  )

  const svgHeader = template.match(/<svg[^>]*>/)?.[0] || '<svg>'
  const textSvg = `${svgHeader}${processedText.join('')}</svg>`

  return textSvg
}
