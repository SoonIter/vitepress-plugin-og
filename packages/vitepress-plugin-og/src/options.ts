import type { Options, ResolvedOptions } from './types.js'

export async function resolveOptions(userOptions: Options): Promise<ResolvedOptions> {
  const defaultOptions: ResolvedOptions = {
    domain: '',
    outDir: 'og',
    ogTemplate: '.vitepress/og-template.svg',
    maxTitleSizePerLine: 30,
  }

  const options = {
    ...defaultOptions,
    ...userOptions,
  }

  if (typeof options.resvgOptions === 'function') {
    options.resvgOptions = await options.resvgOptions()
  }

  return options as ResolvedOptions
}
