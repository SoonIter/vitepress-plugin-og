import type { ResolvedOptions } from './types.js'
import { Buffer } from 'node:buffer'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import sharp from 'sharp'

const templates = new Map<string, string>()
const baseImages = new Map<string, Buffer>() // 缓存背景图片（不含文字）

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

  // 生成或获取缓存的背景图（不含文字内容）
  if (!baseImages.has(options.ogTemplate)) {
    // 将所有 {{...}} 占位符替换为空字符串，生成纯背景
    const baseSvg = ogTemplate.replace(/\{\{([^}]+)\}\}/g, '')
    const baseImageBuffer = await sharp(Buffer.from(baseSvg))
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

  // 创建只包含文字的 SVG 层（透明背景）
  const textOnlySvg = createTextLayerSvg(ogTemplate, data)

  // 将文字 SVG 转为 PNG
  const textLayerBuffer = await sharp(Buffer.from(textOnlySvg))
    .resize(1200, 630)
    .png()
    .toBuffer()

  // 在背景图上叠加文字层
  const baseImageBuffer = baseImages.get(options.ogTemplate)!
  await sharp(baseImageBuffer)
    .composite([{
      input: textLayerBuffer,
      blend: 'over',
    }])
    .png()
    .toFile(output)
}

/**
 * 创建只包含文字的 SVG 层（透明背景）
 * 通过保留 SVG 结构但移除背景元素，只保留文字部分
 */
function createTextLayerSvg(template: string, data: Record<string, string>): string {
  // 先替换文字内容
  let textSvg = template.replace(/\{\{([^}]+)\}\}/g, (_, name) => data[name] || '')

  // 移除所有非文字的可见元素（rect、pattern、linearGradient、image 等）
  // 保留文字元素和必要的 defs
  textSvg = textSvg
    // 移除所有 rect 元素（背景、装饰等）
    .replace(/<rect[^>]*\/>/g, '')
    .replace(/<rect[^>]*>[\s\S]*?<\/rect>/g, '')
    // 移除 pattern 定义
    .replace(/<pattern[^>]*>[\s\S]*?<\/pattern>/g, '')
    // 移除 linearGradient 定义
    .replace(/<linearGradient[^>]*>[\s\S]*?<\/linearGradient>/g, '')
    // 移除 clipPath 定义
    .replace(/<clipPath[^>]*>[\s\S]*?<\/clipPath>/g, '')
    // 移除 image 元素
    .replace(/<image[^>]*\/>/g, '')
    .replace(/<image[^>]*>[\s\S]*?<\/image>/g, '')

  // 确保 SVG 有透明背景（移除或修改填充）
  textSvg = textSvg.replace(
    /<svg([^>]*)>/,
    '<svg$1 style="background: transparent;">',
  )

  return textSvg
}
