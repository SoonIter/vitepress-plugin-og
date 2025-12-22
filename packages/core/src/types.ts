import type { Buffer } from 'node:buffer'

/**
 * resvg render options
 * @see https://github.com/yisibl/resvg-js
 */
export interface ResvgRenderOptions {
  /**
   * Custom font data
   */
  font?: {
    fontBuffers?: Buffer[]
    loadSystemFonts?: boolean
    defaultFontFamily?: string
    defaultFontSize?: number
    serifFamily?: string
    sansSerifFamily?: string
    cursiveFamily?: string
    fantasyFamily?: string
    monospaceFamily?: string
  }
  /**
   * DPI for rendering
   * @default 96
   */
  dpi?: number
  /**
   * Shape rendering mode
   */
  shapeRendering?:
    | 0 // optimizeSpeed
    | 1 // crispEdges
    | 2 // geometricPrecision
  /**
   * Text rendering mode
   */
  textRendering?:
    | 0 // optimizeSpeed
    | 1 // optimizeLegibility
    | 2 // geometricPrecision
  /**
   * Image rendering mode
   */
  imageRendering?: 0 | 1 // optimizeQuality | optimizeSpeed
  /**
   * Fit to dimensions
   */
  fitTo?: {
    mode: 'original' | 'width' | 'height' | 'zoom'
    value?: number
  }
  /**
   * Background color
   */
  background?: string
  /**
   * Log level for resvg
   */
  logLevel?: 'off' | 'error' | 'warn' | 'info' | 'debug' | 'trace'
}

export interface Options {
  /**
   * The domain to use for the generated OG image URLs.
   */
  domain: string
  /**
   * Output directory for the generated OG images.
   *
   * @default 'og'
   */
  outDir?: string
  /**
   * Maximum number of characters per line in the title.
   *
   * @default 30
   */
  maxTitleSizePerLine?: number
  /**
   * The path to the OG image template file.
   *
   * @default '.vitepress/og-template.svg' for VitePress
   * @default 'og-template.svg' for Rspress
   */
  ogTemplate?: string
  /**
   * Options for resvg rendering
   */
  resvgOptions?: ResvgRenderOptions | (() => Promise<ResvgRenderOptions> | ResvgRenderOptions)
}

export interface ResolvedOptions extends Required<Omit<Options, 'resvgOptions'>> {
  resvgOptions?: ResvgRenderOptions
}
