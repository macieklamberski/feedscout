import { createEnrichFn } from '../common/enrich.js'
import type { DiscoverEnrichFn } from '../common/types.js'
import { defaultFeedEnrichers } from './defaults.js'
import type { CreateEnrichFeedFnOptions } from './types.js'

export const createEnrichFeedFn = (options: CreateEnrichFeedFnOptions): DiscoverEnrichFn => {
  return createEnrichFn(options, defaultFeedEnrichers)
}
