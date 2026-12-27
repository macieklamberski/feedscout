import { createEnrichFn } from '../common/enrich.js'
import type { DiscoverEnrichFn } from '../common/types.js'
import { defaultFaviconEnrichers } from './defaults.js'
import type { CreateEnrichFaviconFnOptions } from './types.js'

export const createEnrichFaviconFn = (options: CreateEnrichFaviconFnOptions): DiscoverEnrichFn => {
  return createEnrichFn(options, defaultFaviconEnrichers)
}
