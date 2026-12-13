import type { DiscoverOnErrorFn, FetchFn, RepairUrlFn, ResolveUrlFn } from '../../common/types.js'

export type HubResult = {
  hub: string
  topic: string
}

export type DiscoverHubsMethodsConfig = Array<'headers' | 'html' | 'feed'>

export type DiscoverHubsOptions = {
  methods?: DiscoverHubsMethodsConfig
  fetchFn?: FetchFn
  repairUrlFn?: RepairUrlFn
  resolveUrlFn?: ResolveUrlFn
  onError?: DiscoverOnErrorFn
}
