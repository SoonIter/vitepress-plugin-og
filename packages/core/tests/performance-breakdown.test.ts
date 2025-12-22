import type { ResolvedOptions } from '../src/types'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { generateOgImage } from '../src/og'

describe('performance breakdown analysis', () => {
  const testDir = join(process.cwd(), 'test-perf-breakdown')
  const templatePath = join(testDir, 'template.svg')

  const mockTemplate = `<svg width="1200" height="630" viewBox="0 0 1200 630" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="#020202"/>
  <rect width="890" height="630" fill="url(#gradient)"/>
  <text fill="#E5E5E5" xml:space="preserve" style="white-space: pre" font-family="Arial" font-size="56" font-weight="500">
    <tspan x="140" y="215">{{line1}}</tspan>
  </text>
  <text fill="#E5E5E5" xml:space="preserve" style="white-space: pre" font-family="Arial" font-size="56" font-weight="500">
    <tspan x="140" y="295">{{line2}}</tspan>
  </text>
  <text fill="#E5E5E5" xml:space="preserve" style="white-space: pre" font-family="Arial" font-size="56" font-weight="500">
    <tspan x="140" y="375">{{line3}}</tspan>
  </text>
  <defs>
    <linearGradient id="gradient" x1="0" y1="315" x2="890" y2="315">
      <stop offset="0.46" stop-color="#020202"/>
      <stop offset="1" stop-opacity="0"/>
    </linearGradient>
  </defs>
</svg>`

  const options: ResolvedOptions = {
    domain: 'https://example.com',
    outDir: 'og',
    ogTemplate: templatePath,
    maxTitleSizePerLine: 40,
  }

  beforeAll(() => {
    if (!existsSync(testDir)) {
      mkdirSync(testDir, { recursive: true })
    }
    writeFileSync(templatePath, mockTemplate, 'utf-8')
  })

  afterAll(() => {
    if (existsSync(testDir)) {
      rmSync(testDir, { recursive: true })
    }
  })

  it('should measure first image generation (including base image creation)', async () => {
    const title = 'First Image - Includes Base Generation'
    const output = join(testDir, 'first.png')

    const start = performance.now()
    await generateOgImage({ title }, output, options)
    const time = performance.now() - start

    console.log(`\n📊 First Image (with base cache creation):`)
    console.log(`   Time: ${time.toFixed(2)}ms`)

    expect(existsSync(output)).toBe(true)
  })

  it('should measure subsequent image generation (using cached base)', async () => {
    const times: number[] = []

    for (let i = 0; i < 10; i++) {
      const title = `Test Image ${i}`
      const output = join(testDir, `test-${i}.png`)

      const start = performance.now()
      await generateOgImage({ title }, output, options)
      const time = performance.now() - start

      times.push(time)
    }

    const avgTime = times.reduce((a, b) => a + b, 0) / times.length
    const minTime = Math.min(...times)
    const maxTime = Math.max(...times)

    console.log(`\n📊 Subsequent Images (cached base):`)
    console.log(`   Average: ${avgTime.toFixed(2)}ms`)
    console.log(`   Min: ${minTime.toFixed(2)}ms`)
    console.log(`   Max: ${maxTime.toFixed(2)}ms`)
    console.log(`   Times: ${times.map(t => t.toFixed(1)).join(', ')}ms`)
  }, 10000)
})
